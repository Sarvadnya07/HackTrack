"""Shared scraper interface with rate limiting, retries, timeouts, and robots.txt checks."""

from __future__ import annotations

import asyncio
import ipaddress
import logging
import socket
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlparse, urlsplit, urlunsplit
from urllib.robotparser import RobotFileParser

import httpx

logger = logging.getLogger("hacktrack.scrapers")


def _assert_public_ip(raw_ip: str, host: str) -> str:
    addr = ipaddress.ip_address(raw_ip)
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        addr = addr.ipv4_mapped
    if (
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_reserved
        or addr.is_unspecified
        or addr.is_multicast
    ):
        raise ValueError(f"Blocked non-public IP address for {host}: {raw_ip}")
    return str(addr)


def resolve_and_validate_public_url(url: str) -> tuple[str, list[str]]:
    """Validate URL scheme/host and resolve DNS once, rejecting any non-public IP."""
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError(f"Unsupported or invalid URL scheme: {parsed.scheme!r}")
    host = parsed.hostname.strip().lower()
    check_host = host.rstrip(".")
    if check_host in {"localhost", "metadata.google.internal"} or check_host.endswith(".local"):
        raise ValueError(f"Blocked internal hostname: {host}")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
        try:
            infos = socket.getaddrinfo(host, port, proto=socket.IPPROTO_TCP)
        except socket.gaierror as exc:
            raise ValueError(f"Could not resolve hostname: {host}") from exc
        if not infos:
            raise ValueError(f"Could not resolve hostname: {host}")
        validated_ips: list[str] = []
        seen: set[str] = set()
        for info in infos:
            normalized = _assert_public_ip(info[4][0], host)
            if normalized not in seen:
                seen.add(normalized)
                validated_ips.append(normalized)
        return host, validated_ips
    normalized_ip = _assert_public_ip(host, host)
    return normalized_ip, [normalized_ip]


def validate_public_http_url(url: str, *, resolve_dns: bool = False) -> None:
    """Reject non-http(s) schemes and private/loopback/link-local hosts (SSRF guard)."""
    if resolve_dns:
        resolve_and_validate_public_url(url)
        return
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError(f"Unsupported or invalid URL scheme: {parsed.scheme!r}")
    host = parsed.hostname.strip().lower()
    check_host = host.rstrip(".")
    if check_host in {"localhost", "metadata.google.internal"} or check_host.endswith(".local"):
        raise ValueError(f"Blocked internal hostname: {host}")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return
    _assert_public_ip(host, host)


def _pin_url_to_ip(url: str, ip: str) -> tuple[str, dict[str, str], dict[str, str]]:
    """Rewrite URL host to a pinned IP literal while preserving Host header and TLS SNI."""
    parsed = urlsplit(url)
    original_host = (parsed.hostname or "").strip().lower()
    addr = ipaddress.ip_address(ip)
    ip_literal = f"[{addr}]" if isinstance(addr, ipaddress.IPv6Address) else str(addr)
    port = parsed.port
    pinned_netloc = f"{ip_literal}:{port}" if port is not None else ip_literal
    pinned_url = urlunsplit((parsed.scheme, pinned_netloc, parsed.path, parsed.query, parsed.fragment))
    headers = {"Host": parsed.netloc}
    extensions = {"sni_hostname": original_host} if parsed.scheme == "https" else {}
    return pinned_url, headers, extensions


@dataclass
class RawEvent:
    source_platform: str
    title: str
    source_url: str | None = None
    description: str | None = None
    organizer: str | None = None
    organizer_url: str | None = None
    category: str = "Hackathon"
    event_type: str | None = "hackathon"
    start_date: str | None = None
    end_date: str | None = None
    registration_deadline: str | None = None
    location: str | None = None
    venue: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    pincode: str | None = None
    format: str | None = None
    prize_pool: str | None = None
    tags: list[str] = field(default_factory=list)
    required_skills: list[str] = field(default_factory=list)
    difficulty: str | None = None
    registration_url: str | None = None
    cover_image_url: str | None = None


class BaseScraper(ABC):
    """Base class for permitted public event scrapers."""

    source_name: str = "unknown"
    user_agent: str = "HackTrackBot/1.0 (+https://hacktrack.app)"
    timeout_seconds: float = 15.0
    max_retries: int = 2
    rate_limit_seconds: float = 1.0

    def __init__(self) -> None:
        self._last_request_ts: float = 0.0
        self._robots_cache: dict[str, RobotFileParser] = {}

    async def _respect_rate_limit(self) -> None:
        loop = asyncio.get_running_loop()
        elapsed = loop.time() - self._last_request_ts
        if elapsed < self.rate_limit_seconds:
            await asyncio.sleep(self.rate_limit_seconds - elapsed)
        self._last_request_ts = loop.time()

    async def _is_allowed_by_robots(
        self,
        client: httpx.AsyncClient,
        url: str,
        *,
        pinned_ip: str | None = None,
    ) -> bool:
        parsed = urlparse(url)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if origin not in self._robots_cache:
            parser = RobotFileParser()
            try:
                robots_url = f"{origin}/robots.txt"
                if pinned_ip is None:
                    _, validated_ips = resolve_and_validate_public_url(robots_url)
                    pinned_ip = validated_ips[0]
                pinned_url, req_headers, req_extensions = _pin_url_to_ip(robots_url, pinned_ip)
                resp = await client.get(
                    pinned_url,
                    headers=req_headers,
                    extensions=req_extensions,
                    timeout=5.0,
                )
                if resp.status_code == 200:
                    parser.parse(resp.text.splitlines())
                else:
                    parser.allow_all = True
            except ValueError:
                raise
            except Exception:  # noqa: BLE001 - fail open only for missing robots.txt
                parser.allow_all = True
            self._robots_cache[origin] = parser
        return self._robots_cache[origin].can_fetch(self.user_agent, url)

    async def _fetch_pinned(
        self,
        url: str,
        *,
        accept: str,
        params: dict | None = None,
        max_redirects: int = 3,
    ) -> httpx.Response:
        _, initial_ips = resolve_and_validate_public_url(url)
        headers = {"User-Agent": self.user_agent, "Accept": accept}
        last_error: Exception | None = None
        async with httpx.AsyncClient(
            timeout=self.timeout_seconds,
            headers=headers,
            follow_redirects=False,
            trust_env=False,
        ) as client:
            if not await self._is_allowed_by_robots(client, url, pinned_ip=initial_ips[0]):
                raise PermissionError(f"Blocked by robots.txt for {url}")
            for attempt in range(self.max_retries + 1):
                await self._respect_rate_limit()
                current_url = url
                current_params = params
                try:
                    for hop in range(max_redirects + 1):
                        if attempt == 0 and hop == 0:
                            validated_ips = initial_ips
                        else:
                            _, validated_ips = resolve_and_validate_public_url(current_url)
                        pinned_url, req_headers, req_extensions = _pin_url_to_ip(current_url, validated_ips[0])
                        response = await client.get(
                            pinned_url,
                            params=current_params,
                            headers=req_headers,
                            extensions=req_extensions,
                        )
                        if response.status_code in {301, 302, 303, 307, 308}:
                            location = response.headers.get("location")
                            if not location:
                                raise ValueError("Redirect missing Location header")
                            current_url = urljoin(current_url, location)
                            current_params = None
                            continue
                        response.raise_for_status()
                        return response
                    raise ValueError(f"Too many redirects fetching {url}")
                except ValueError:
                    raise
                except Exception as exc:  # noqa: BLE001 - retry loop
                    last_error = exc
                    logger.warning(
                        "Scraper %s fetch attempt %d failed for %s: %s",
                        self.source_name,
                        attempt + 1,
                        current_url,
                        type(exc).__name__,
                    )
                    if attempt < self.max_retries:
                        await asyncio.sleep(0.5 * (attempt + 1))
        raise RuntimeError(f"Failed to fetch {url} after {self.max_retries + 1} attempts") from last_error

    async def fetch_json(self, url: str, *, params: dict | None = None, max_redirects: int = 3) -> dict | list:
        response = await self._fetch_pinned(
            url,
            accept="application/json",
            params=params,
            max_redirects=max_redirects,
        )
        return response.json()

    async def fetch_text(
        self,
        url: str,
        *,
        accept: str = "text/html, text/plain;q=0.9",
        max_redirects: int = 3,
    ) -> str:
        response = await self._fetch_pinned(url, accept=accept, max_redirects=max_redirects)
        return response.text

    @abstractmethod
    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        """Fetch raw public events from the configured source."""
