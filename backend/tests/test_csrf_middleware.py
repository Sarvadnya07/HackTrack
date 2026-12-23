import asyncio
from types import SimpleNamespace

import pytest
from starlette.requests import Request
from starlette.responses import Response

from app.api.middleware.csrf import CSRFMiddleware
from app.config import settings


def make_request(headers, path="/auth/login", method="POST"):
    return Request({
        "type": "http", "http_version": "1.1", "method": method, "scheme": "https",
        "path": path, "raw_path": path.encode(), "query_string": b"",
        "headers": headers, "client": ("127.0.0.1", 1234), "server": ("testserver", 443),
        "app": SimpleNamespace(),
    })


def test_csrf_rejects_untrusted_origin():
    middleware = CSRFMiddleware(None)

    async def next_response(_request):
        return Response("ok")

    response = asyncio.run(middleware.dispatch(make_request([
        (b"origin", b"https://attacker.example"),
        (b"cookie", f"{settings.CSRF_COOKIE_NAME}=abc".encode()),
        (b"x-csrf-token", b"abc"),
    ]), next_response))
    assert response.status_code == 403


def test_csrf_accepts_matching_double_submit_token_from_allowed_origin():
    middleware = CSRFMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    response = asyncio.run(middleware.dispatch(make_request([
        (b"origin", b"http://localhost:3000"),
        (b"cookie", f"{settings.CSRF_COOKIE_NAME}=abc".encode()),
        (b"x-csrf-token", b"abc"),
    ]), next_response))
    assert response.status_code == 200


@pytest.mark.parametrize("headers", [
    [(b"origin", b"http://localhost:3000")],
    [(b"origin", b"http://localhost:3000"), (b"x-csrf-token", b"abc")],
    [(b"origin", b"http://localhost:3000"), (b"cookie", f"{settings.CSRF_COOKIE_NAME}=abc".encode())],
    [
        (b"origin", b"http://localhost:3000"),
        (b"cookie", f"{settings.CSRF_COOKIE_NAME}=cookie-value".encode()),
        (b"x-csrf-token", b"different-header-value"),
    ],
])
def test_auth_writes_reject_missing_or_mismatched_csrf_values(headers):
    middleware = CSRFMiddleware(None)

    async def next_response(_request):
        return Response("should not run", status_code=200)

    response = asyncio.run(middleware.dispatch(make_request(headers), next_response))
    assert response.status_code == 403


def test_logout_requires_csrf_for_session_cookie():
    middleware = CSRFMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    missing = asyncio.run(middleware.dispatch(make_request([
        (b"origin", b"http://localhost:3000"),
        (b"cookie", f"{settings.AUTH_COOKIE_NAME}=session-value".encode()),
    ], path="/auth/logout"), next_response))
    matching = asyncio.run(middleware.dispatch(make_request([
        (b"origin", b"http://localhost:3000"),
        (b"cookie", f"{settings.AUTH_COOKIE_NAME}=session-value; {settings.CSRF_COOKIE_NAME}=csrf-value".encode()),
        (b"x-csrf-token", b"csrf-value"),
    ], path="/auth/logout"), next_response))
    assert missing.status_code == 403
    assert matching.status_code == 200


def test_safe_methods_do_not_require_origin_or_csrf():
    middleware = CSRFMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    response = asyncio.run(middleware.dispatch(make_request([], path="/auth/session", method="GET"), next_response))
    assert response.status_code == 200


@pytest.mark.parametrize(
    ("origin", "expected_status"),
    [
        ("http://localhost:3000", 200),
        ("http://127.0.0.1:3000", 403),
        ("https://evil.test", 403),
    ],
)
def test_canonical_localhost_origin_enforcement(monkeypatch, origin, expected_status):
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", ["http://localhost:3000"])
    middleware = CSRFMiddleware(None)

    async def next_response(_request):
        return Response("ok", status_code=200)

    response = asyncio.run(
        middleware.dispatch(
            make_request(
                [
                    (b"origin", origin.encode()),
                    (b"cookie", f"{settings.CSRF_COOKIE_NAME}=abc".encode()),
                    (b"x-csrf-token", b"abc"),
                ]
            ),
            next_response,
        )
    )
    assert response.status_code == expected_status
