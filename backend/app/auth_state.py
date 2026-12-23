"""Shared authentication state: Redis in production, explicit memory mode in local development."""

from __future__ import annotations

import asyncio
import hashlib
import math
import os
import secrets
import time
from collections import defaultdict, deque
from ipaddress import ip_address
from typing import Protocol
from urllib.parse import urlparse

from redis.asyncio import Redis

from app.config import Settings


_SLIDING_WINDOW_LIMIT = """
local redis_time = redis.call('TIME')
local now_ms = tonumber(redis_time[1]) * 1000 + math.floor(tonumber(redis_time[2]) / 1000)
local window_ms = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now_ms - window_ms)
local count = redis.call('ZCARD', KEYS[1])
if count >= limit then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  local retry_after = math.ceil((tonumber(oldest[2]) + window_ms - now_ms) / 1000)
  return {0, retry_after, count}
end
redis.call('ZADD', KEYS[1], now_ms, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window_ms)
return {1, 0, count + 1}
"""

_LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}
_WORKER_ENV_VARS = ("WEB_CONCURRENCY", "UVICORN_WORKERS", "GUNICORN_WORKERS")


class AuthStateBackend(Protocol):
    async def check_rate_limit(
        self, path: str, client_ip: str, limit: int, window_seconds: int
    ) -> tuple[bool, int, int]: ...

    async def is_session_revoked(self, token_id: str) -> bool: ...

    async def revoke_session(self, token_id: str, ttl_seconds: int) -> None: ...

    async def ping(self) -> bool: ...

    async def close(self) -> None: ...


def _is_loopback_host(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False


def _is_loopback_origin(origin: str) -> bool:
    parsed = urlparse(origin)
    return parsed.scheme in {"http", "https"} and bool(parsed.hostname) and parsed.hostname in _LOOPBACK_HOSTS


def validate_memory_mode(settings: Settings, environ: dict[str, str] | None = None) -> None:
    """Enforce every guard for the process-local development backend."""
    environment = (environ if environ is not None else os.environ).copy()
    problems: list[str] = []
    if settings.AUTH_STATE_BACKEND != "memory":
        return
    if settings.ENVIRONMENT.lower() != "development":
        problems.append("ENVIRONMENT must be development")
    if not settings.DEBUG:
        problems.append("DEBUG must be true")
    if settings.HOST not in _LOOPBACK_HOSTS:
        problems.append("HOST must bind to loopback")
    if settings.TRUSTED_PROXY_IPS.strip():
        problems.append("TRUSTED_PROXY_IPS must be empty")
    if not settings.ALLOWED_ORIGINS or not all(_is_loopback_origin(item) for item in settings.ALLOWED_ORIGINS):
        problems.append("ALLOWED_ORIGINS must contain loopback origins only")
    if not settings.AUTH_DEV_MEMORY_SINGLE_PROCESS:
        problems.append("AUTH_DEV_MEMORY_SINGLE_PROCESS must be true")
    if not settings.AUTH_DEV_MEMORY_SINGLE_WORKER:
        problems.append("AUTH_DEV_MEMORY_SINGLE_WORKER must be true")
    for variable in _WORKER_ENV_VARS:
        value = environment.get(variable)
        if value is not None and value.strip() not in {"", "1"}:
            problems.append(f"{variable} must be unset or 1")
    if problems:
        raise ValueError("Unsafe development memory auth state configuration: " + "; ".join(problems))


class RedisAuthState:
    def __init__(self, url: str, connect_timeout: float, socket_timeout: float):
        self._redis = Redis.from_url(
            url,
            decode_responses=True,
            socket_connect_timeout=connect_timeout,
            socket_timeout=socket_timeout,
            health_check_interval=30,
        )

    @staticmethod
    def _rate_key(path: str, client_ip: str) -> str:
        identity = hashlib.sha256(client_ip.encode("utf-8")).hexdigest()
        return f"hacktrack:auth-rate:{path}:{identity}"

    @staticmethod
    def _revoked_key(token_id: str) -> str:
        return f"hacktrack:revoked-session:{token_id}"

    async def check_rate_limit(
        self, path: str, client_ip: str, limit: int, window_seconds: int
    ) -> tuple[bool, int, int]:
        allowed, retry_after, count = await self._redis.eval(
            _SLIDING_WINDOW_LIMIT,
            1,
            self._rate_key(path, client_ip),
            int(window_seconds) * 1000,
            int(limit),
            secrets.token_urlsafe(12),
        )
        return bool(int(allowed)), max(0, int(retry_after)), int(count)

    async def is_session_revoked(self, token_id: str) -> bool:
        return bool(await self._redis.exists(self._revoked_key(token_id)))

    async def revoke_session(self, token_id: str, ttl_seconds: int) -> None:
        await self._redis.setex(self._revoked_key(token_id), max(1, int(ttl_seconds)), "1")

    async def ping(self) -> bool:
        return bool(await self._redis.ping())

    async def close(self) -> None:
        await self._redis.aclose()


class MemoryAuthState:
    """Single-process, non-persistent state for explicitly approved local development only."""

    def __init__(self) -> None:
        self._rate_events: dict[str, deque[float]] = defaultdict(deque)
        self._revoked_until: dict[str, float] = {}
        self._lock = asyncio.Lock()

    @staticmethod
    def _rate_key(path: str, client_ip: str) -> str:
        identity = hashlib.sha256(client_ip.encode("utf-8")).hexdigest()
        return f"{path}:{identity}"

    async def check_rate_limit(
        self, path: str, client_ip: str, limit: int, window_seconds: int
    ) -> tuple[bool, int, int]:
        now = time.monotonic()
        window = float(window_seconds)
        key = self._rate_key(path, client_ip)
        async with self._lock:
            events = self._rate_events[key]
            while events and events[0] <= now - window:
                events.popleft()
            if len(events) >= limit:
                retry_after = max(1, math.ceil(events[0] + window - now))
                return False, retry_after, len(events)
            events.append(now)
            return True, 0, len(events)

    async def is_session_revoked(self, token_id: str) -> bool:
        now = time.monotonic()
        async with self._lock:
            expires_at = self._revoked_until.get(token_id)
            if expires_at is None:
                return False
            if expires_at <= now:
                self._revoked_until.pop(token_id, None)
                return False
            return True

    async def revoke_session(self, token_id: str, ttl_seconds: int) -> None:
        async with self._lock:
            self._revoked_until[token_id] = time.monotonic() + max(1, int(ttl_seconds))

    async def ping(self) -> bool:
        return True

    async def close(self) -> None:
        return None


def create_auth_state(settings: Settings) -> AuthStateBackend:
    if settings.AUTH_STATE_BACKEND == "memory":
        validate_memory_mode(settings)
        return MemoryAuthState()
    return RedisAuthState(
        settings.REDIS_URL,
        connect_timeout=settings.REDIS_CONNECT_TIMEOUT_SECONDS,
        socket_timeout=settings.REDIS_SOCKET_TIMEOUT_SECONDS,
    )
