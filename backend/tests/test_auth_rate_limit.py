from types import SimpleNamespace

import math
import pytest
from starlette.requests import Request
from starlette.responses import Response

from app.api.middleware.rate_limit import AuthRateLimitMiddleware, client_ip
from app.auth_state import MemoryAuthState, RedisAuthState
from app.config import settings


class FakeAuthState:
    def __init__(self):
        self.events = {}
        self.now_ms = 0

    async def check_rate_limit(self, path, identity, limit, window_seconds):
        key = (path, identity)
        window_ms = window_seconds * 1000
        events = [event for event in self.events.get(key, []) if event > self.now_ms - window_ms]
        self.events[key] = events
        if len(events) >= limit:
            retry = math.ceil((events[0] + window_ms - self.now_ms) / 1000)
            return False, retry, len(events)
        events.append(self.now_ms)
        return True, 0, len(events)


class BrokenAuthState:
    async def check_rate_limit(self, *_args):
        raise OSError("unavailable")


def make_request(path="/auth/login", method="POST", peer="192.0.2.10", headers=None, app=None):
    return Request({
        "type": "http", "http_version": "1.1", "method": method, "scheme": "http",
        "path": path, "raw_path": path.encode(), "query_string": b"", "headers": headers or [],
        "client": (peer, 12345), "server": ("testserver", 80), "app": app,
    })


@pytest.mark.asyncio
async def test_login_limit_returns_429_after_configured_attempts(monkeypatch):
    monkeypatch.setattr(settings, "AUTH_LOGIN_RATE_LIMIT", 2)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "")
    app = SimpleNamespace(state=SimpleNamespace(auth_state=FakeAuthState()))
    middleware = AuthRateLimitMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    first = await middleware.dispatch(make_request(app=app), next_response)
    second = await middleware.dispatch(make_request(app=app), next_response)
    third = await middleware.dispatch(make_request(app=app), next_response)
    assert first.status_code == second.status_code == 200
    assert third.status_code == 429
    assert third.headers["Retry-After"] == "60"


@pytest.mark.asyncio
async def test_registration_uses_its_own_limit(monkeypatch):
    monkeypatch.setattr(settings, "AUTH_REGISTER_RATE_LIMIT", 1)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "")
    app = SimpleNamespace(state=SimpleNamespace(auth_state=FakeAuthState()))
    middleware = AuthRateLimitMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    assert (await middleware.dispatch(make_request("/auth/register", app=app), next_response)).status_code == 200
    assert (await middleware.dispatch(make_request("/auth/register", app=app), next_response)).status_code == 429


@pytest.mark.asyncio
async def test_sliding_window_resets_and_separates_clients(monkeypatch):
    monkeypatch.setattr(settings, "AUTH_LOGIN_RATE_LIMIT", 1)
    monkeypatch.setattr(settings, "AUTH_LOGIN_RATE_WINDOW_SECONDS", 10)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "")
    state = FakeAuthState()
    app = SimpleNamespace(state=SimpleNamespace(auth_state=state))
    middleware = AuthRateLimitMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    assert (await middleware.dispatch(make_request(app=app), next_response)).status_code == 200
    assert (await middleware.dispatch(make_request(app=app), next_response)).status_code == 429
    other_client = make_request(peer="192.0.2.11", app=app)
    assert (await middleware.dispatch(other_client, next_response)).status_code == 200
    state.now_ms = 10_000
    assert (await middleware.dispatch(make_request(app=app), next_response)).status_code == 200


def test_forwarded_header_is_ignored_when_peer_is_untrusted(monkeypatch):
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "10.0.0.0/8")
    request = make_request(headers=[(b"x-forwarded-for", b"198.51.100.8")])
    assert client_ip(request) == "192.0.2.10"


def test_forwarded_chain_is_used_only_behind_trusted_proxy(monkeypatch):
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "10.0.0.0/8")
    request = make_request(peer="10.0.0.2", headers=[(b"x-forwarded-for", b"198.51.100.8, 10.0.0.1")])
    assert client_ip(request) == "198.51.100.8"


@pytest.mark.asyncio
async def test_auth_endpoints_fail_closed_when_state_is_missing():
    app = SimpleNamespace(state=SimpleNamespace(auth_state=None))
    middleware = AuthRateLimitMiddleware(None)

    async def next_response(_request):
        return Response("should not execute", status_code=200)

    response = await middleware.dispatch(make_request(app=app), next_response)
    assert response.status_code == 503
    assert response.headers["Retry-After"] == "5"


@pytest.mark.asyncio
async def test_auth_endpoints_fail_closed_when_state_operation_fails():
    app = SimpleNamespace(state=SimpleNamespace(auth_state=BrokenAuthState()))
    middleware = AuthRateLimitMiddleware(None)

    async def next_response(_request):
        return Response("should not execute", status_code=200)

    response = await middleware.dispatch(make_request(app=app), next_response)
    assert response.status_code == 503


def test_rate_limit_key_hashes_client_ip_once_and_deterministically():
    ip_a = "198.51.100.10"
    ip_b = "198.51.100.11"
    mem_a1 = MemoryAuthState._rate_key("/auth/login", ip_a)
    mem_a2 = MemoryAuthState._rate_key("/auth/login", ip_a)
    mem_b = MemoryAuthState._rate_key("/auth/login", ip_b)
    assert mem_a1 == mem_a2
    assert mem_a1 != mem_b
    assert ip_a not in mem_a1
    assert ip_b not in mem_b

    red_a1 = RedisAuthState._rate_key("/auth/login", ip_a)
    red_a2 = RedisAuthState._rate_key("/auth/login", ip_a)
    red_b = RedisAuthState._rate_key("/auth/login", ip_b)
    assert red_a1 == red_a2
    assert red_a1 != red_b
    assert ip_a not in red_a1
    assert ip_b not in red_b


@pytest.mark.asyncio
async def test_rate_limit_middleware_passes_raw_ip_to_state_for_single_hash(monkeypatch):
    monkeypatch.setattr(settings, "TRUSTED_PROXY_IPS", "")
    seen = []

    class RecordingState:
        async def check_rate_limit(self, path, identity, _limit, _window):
            seen.append((path, identity))
            return True, 0, 1

    app = SimpleNamespace(state=SimpleNamespace(auth_state=RecordingState()))
    middleware = AuthRateLimitMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    await middleware.dispatch(make_request(peer="192.0.2.55", app=app), next_response)
    assert seen == [("/auth/login", "192.0.2.55")]
