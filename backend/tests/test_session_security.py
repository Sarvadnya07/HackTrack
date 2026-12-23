from datetime import datetime, timedelta, timezone

from starlette.responses import Response

from app.api.routes.auth import _set_session_cookies
from app.config import settings


def test_production_session_cookie_is_http_only_secure_and_same_site(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    response = Response()
    expires = datetime.now(timezone.utc) + timedelta(minutes=15)
    _set_session_cookies(response, "opaque-session-value", expires, "csrf-value")
    headers = [value.decode().lower() for name, value in response.raw_headers if name.lower() == b"set-cookie"]
    session = next(value for value in headers if settings.AUTH_COOKIE_NAME.lower() in value)
    csrf = next(value for value in headers if settings.CSRF_COOKIE_NAME.lower() in value)
    assert "httponly" in session and "secure" in session and "samesite=lax" in session
    assert "httponly" not in csrf and "secure" in csrf and "samesite=lax" in csrf
    assert "path=/" in session and "domain=" not in session
    assert "max-age=" in session and "expires=" in session
