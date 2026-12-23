"""Sliding-window limits for public authentication endpoints."""

import ipaddress

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import settings
from app.logging_config import log_dependency_failure


def client_ip(request: Request) -> str:
    """Use forwarded addresses only when the immediate peer is explicitly trusted."""
    peer = request.client.host if request.client else "unknown"
    try:
        peer_ip = ipaddress.ip_address(peer)
    except ValueError:
        return peer
    if not any(peer_ip in network for network in settings.trusted_proxy_networks):
        return str(peer_ip)

    forwarded = request.headers.get("x-forwarded-for", "")
    if not forwarded:
        return str(peer_ip)
    try:
        chain = [ipaddress.ip_address(item.strip()) for item in forwarded.split(",")]
    except ValueError:
        return str(peer_ip)
    chain.append(peer_ip)
    for candidate in reversed(chain):
        if not any(candidate in network for network in settings.trusted_proxy_networks):
            return str(candidate)
    return str(chain[0])


def _unavailable() -> JSONResponse:
    return JSONResponse(
        {"detail": "Authentication temporarily unavailable"},
        status_code=503,
        headers={"Retry-After": "5"},
    )


class AuthRateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        rules = {
            "/auth/login": (settings.AUTH_LOGIN_RATE_LIMIT, settings.AUTH_LOGIN_RATE_WINDOW_SECONDS),
            "/auth/register": (settings.AUTH_REGISTER_RATE_LIMIT, settings.AUTH_REGISTER_RATE_WINDOW_SECONDS),
        }
        rule = rules.get(request.url.path)
        if request.method != "POST" or rule is None:
            return await call_next(request)

        identity = client_ip(request)
        auth_state = getattr(request.app.state, "auth_state", None)
        limit, window = rule
        try:
            if auth_state is None:
                raise RuntimeError("Auth state backend is not initialized")
            allowed, retry_after, _count = await auth_state.check_rate_limit(
                request.url.path, identity, limit, window
            )
        except Exception as error:  # noqa: BLE001 - dependency boundary
            log_dependency_failure(
                "auth.rate_limit.check",
                "auth_state",
                error,
                route=request.url.path,
                method=request.method,
            )
            return _unavailable()
        if not allowed:
            retry_after = max(1, int(retry_after))
            return JSONResponse(
                {"detail": "Too many authentication attempts. Try again later."},
                status_code=429,
                headers={"Retry-After": str(retry_after)},
            )
        return await call_next(request)
