"""Origin-bound double-submit CSRF protection for cookie-authenticated writes."""

import secrets
from hmac import compare_digest

from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import settings


class CSRFMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        if request.method not in {"POST", "PUT", "PATCH", "DELETE"}:
            return await call_next(request)

        origin = request.headers.get("origin")
        if not origin or origin not in settings.ALLOWED_ORIGINS:
            return JSONResponse({"detail": "Request origin is not allowed"}, status_code=403)

        is_auth_write = request.url.path in {"/auth/login", "/auth/register"}
        has_session = settings.AUTH_COOKIE_NAME in request.cookies
        if is_auth_write or has_session:
            cookie_token = request.cookies.get(settings.CSRF_COOKIE_NAME, "")
            header_token = request.headers.get("x-csrf-token", "")
            if not cookie_token or not header_token or not compare_digest(cookie_token, header_token):
                return JSONResponse({"detail": "CSRF validation failed"}, status_code=403)
        return await call_next(request)


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)
