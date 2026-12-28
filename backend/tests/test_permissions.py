import asyncio
import secrets
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException
import jwt
from sqlalchemy.exc import OperationalError, ProgrammingError
from starlette.requests import Request

from app.config import settings
from app.core.permissions import (
    PERMISSION_ADMIN_USERS_READ,
    get_current_active_user,
    has_permission,
    require_permission,
    require_roles,
)
from app.dependencies import LegacySession, get_current_authenticated_user, get_current_user_id


class Result:
    def __init__(self, value):
        self.value = value

    def scalar_one_or_none(self):
        return self.value


class Database:
    def __init__(self, value):
        self.value = value

    async def execute(self, _query):
        return Result(self.value)


class State:
    def __init__(self, revoked=False):
        self.revoked = revoked

    async def is_session_revoked(self, _token_id):
        return self.revoked


def authenticated_request(user_id, state=None):
    token = jwt.encode(
        {"sub": str(user_id), "jti": secrets.token_urlsafe(12), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        settings.jwt_secret,
        algorithm=settings.ALGORITHM,
    )
    return Request({
        "type": "http", "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/private", "raw_path": b"/private", "query_string": b"",
        "headers": [(b"cookie", f"{settings.AUTH_COOKIE_NAME}={token}".encode())],
        "client": ("127.0.0.1", 1234), "server": ("testserver", 80),
        "app": SimpleNamespace(state=SimpleNamespace(auth_state=state or State())),
    })


def active_user(role="admin", active=True):
    return SimpleNamespace(role=role, is_active=active)


def test_role_dependency_requires_recognized_role_at_configuration_time():
    with pytest.raises(ValueError):
        require_roles("organizer")


def test_role_dependency_allows_configured_role():
    admin = active_user()
    role_dependency = require_roles("admin")
    assert asyncio.run(role_dependency(admin)) is admin


def test_role_dependency_denies_other_role():
    with pytest.raises(HTTPException) as error:
        asyncio.run(require_roles("admin")(active_user("user")))
    assert error.value.status_code == 403


def test_permission_map_is_deny_by_default():
    assert has_permission("admin", PERMISSION_ADMIN_USERS_READ)
    assert has_permission("super_admin", PERMISSION_ADMIN_USERS_READ)
    assert not has_permission("user", PERMISSION_ADMIN_USERS_READ)
    assert not has_permission("superuser", PERMISSION_ADMIN_USERS_READ)
    assert not has_permission("admin", "admin:unknown")


def test_unknown_permission_is_rejected_at_configuration_time():
    with pytest.raises(ValueError):
        require_permission("admin:unknown")


def test_permission_dependency_denies_user_and_invalid_role():
    dependency = require_permission(PERMISSION_ADMIN_USERS_READ)
    assert asyncio.run(dependency(active_user("admin"))) is not None
    for role in ("user", "superuser", "organizer"):
        with pytest.raises(HTTPException) as error:
            asyncio.run(dependency(active_user(role)))
        assert error.value.status_code == 403


def test_active_user_dependency_rejects_inactive_and_invalid_role():
    with pytest.raises(HTTPException) as inactive:
        asyncio.run(get_current_active_user(active_user("admin", False)))
    assert inactive.value.status_code == 401
    with pytest.raises(HTTPException) as invalid:
        asyncio.run(get_current_active_user(active_user("superuser", True)))
    assert invalid.value.status_code == 403
    admin = active_user()
    assert asyncio.run(get_current_active_user(admin)) is admin
    with pytest.raises(HTTPException) as missing:
        asyncio.run(get_current_active_user(None))
    assert missing.value.status_code == 401


def test_session_dependency_rejects_anonymous_request():
    request = Request({
        "type": "http", "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/private", "raw_path": b"/private", "query_string": b"", "headers": [],
        "client": ("127.0.0.1", 1234), "server": ("testserver", 80),
        "app": SimpleNamespace(state=SimpleNamespace(auth_state=State())),
    })
    with pytest.raises(HTTPException) as error:
        asyncio.run(get_current_user_id(request, Database(None)))
    assert error.value.status_code == 401


def test_session_dependency_requires_active_database_account():
    user_id = uuid4()
    request = authenticated_request(user_id)
    with pytest.raises(HTTPException) as error:
        asyncio.run(get_current_user_id(request, Database(None)))
    assert error.value.status_code == 401
    assert asyncio.run(get_current_user_id(authenticated_request(user_id), Database(user_id))) == str(user_id)


def test_session_dependency_rejects_revoked_and_fails_closed_on_state_outage():
    user_id = uuid4()
    with pytest.raises(HTTPException) as revoked:
        asyncio.run(get_current_user_id(authenticated_request(user_id, State(True)), Database(user_id)))
    assert revoked.value.status_code == 401

    class BrokenState:
        async def is_session_revoked(self, _token_id):
            raise OSError("unavailable")

    with pytest.raises(HTTPException) as unavailable:
        asyncio.run(get_current_user_id(authenticated_request(user_id, BrokenState()), Database(user_id)))
    assert unavailable.value.status_code == 503
    assert unavailable.value.headers["Retry-After"] == "5"


def test_active_user_dependency_converts_db_outage_to_503_without_leaking_sql():
    user_id = str(uuid4())

    class OperationalDb:
        async def execute(self, _query):
            raise OperationalError("SELECT * FROM users", {}, RuntimeError("postgresql://secret:pw@db:5432/app"))

        async def rollback(self):
            return None

    class TimeoutDb:
        async def execute(self, _query):
            raise TimeoutError("connection timed out at db.internal:5432")

    class ProgrammingDb:
        async def execute(self, _query):
            raise ProgrammingError("SELECT bad_col FROM users", {}, RuntimeError("syntax error"))

    request = authenticated_request(user_id)
    legacy = LegacySession(user_id=user_id, token_id="t", exp=0, issued_at=0)
    for broken_db in (OperationalDb(), TimeoutDb()):
        with pytest.raises(HTTPException) as exc:
            asyncio.run(get_current_authenticated_user(request, broken_db, None, legacy))
        assert exc.value.status_code == 503
        assert exc.value.headers["Retry-After"] == "5"
        assert "SELECT" not in exc.value.detail
        assert "postgresql://" not in exc.value.detail

    with pytest.raises(ProgrammingError):
        asyncio.run(get_current_authenticated_user(request, ProgrammingDb(), None, legacy))
