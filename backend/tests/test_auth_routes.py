import asyncio
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError
from starlette.responses import Response

from app.api.middleware.csrf import CSRFMiddleware
from app.api.routes import auth
from app.api.routes.auth import login, register
from app.auth_state import MemoryAuthState
from app.config import settings
from app.dependencies import get_current_legacy_session, get_db
from app.schemas.user import LoginRequest, RegisterRequest


class DatabaseMustNotBeUsed:
    async def execute(self, _query):
        raise AssertionError("Invalid password must be rejected before database access")


@pytest.mark.parametrize("password", ["short", "é" * 37])
def test_registration_rejects_invalid_password_without_echoing_it(password):
    body = RegisterRequest(name="Test User", email="test@example.com", password=password)
    with pytest.raises(HTTPException) as error:
        asyncio.run(register(body, Response(), DatabaseMustNotBeUsed()))
    assert error.value.status_code == 422
    assert password not in error.value.detail


@pytest.mark.parametrize("password", ["short", "é" * 37])
def test_login_rejects_invalid_password_without_echoing_it(password):
    body = LoginRequest(email="test@example.com", password=password)
    with pytest.raises(HTTPException) as error:
        asyncio.run(login(body, Response(), DatabaseMustNotBeUsed()))
    assert error.value.status_code == 422
    assert password not in error.value.detail


class _Result:
    def __init__(self, value):
        self.value = value

    def scalar_one_or_none(self):
        return self.value


class _UserDb:
    def __init__(self, user_id):
        self.user_id = user_id

    async def execute(self, _statement):
        return _Result(self.user_id)


def _logout_app(db, state=None):
    app = FastAPI()
    app.state.auth_state = state if state is not None else MemoryAuthState()
    app.add_middleware(CSRFMiddleware)
    app.include_router(auth.router)

    async def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    return app


def _csrf(client):
    token = client.get("/auth/csrf").json()["csrf_token"]
    return {"Origin": "http://localhost:3000", "X-CSRF-Token": token}


def _session_cookie(user_id, *, jti="jti-1", exp_delta=timedelta(minutes=15), exp_override=None):
    payload = {"sub": str(user_id)}
    if jti is not None:
        payload["jti"] = jti
    if exp_override is not None:
        payload["exp"] = exp_override
    elif exp_delta is not None:
        payload["exp"] = datetime.now(timezone.utc) + exp_delta
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.ALGORITHM)


def test_logout_valid_session_revokes_token_and_clears_cookies():
    user_id = uuid4()
    state = MemoryAuthState()
    app = _logout_app(_UserDb(user_id), state=state)
    token = _session_cookie(user_id, jti="jti-valid")
    with TestClient(app) as client:
        headers = _csrf(client)
        client.cookies.set(settings.AUTH_COOKIE_NAME, token)
        resp = client.post("/auth/logout", headers=headers)
    assert resp.status_code == 204
    assert asyncio.run(state.is_session_revoked("jti-valid")) is True


@pytest.mark.parametrize("token", [
    None,
    "not-a-jwt",
    _session_cookie(uuid4(), exp_delta=timedelta(minutes=-5)),
    _session_cookie(uuid4(), jti=None),
    _session_cookie(uuid4(), exp_override="not-a-number"),
])
def test_logout_rejects_missing_malformed_expired_or_incomplete_cookie_with_401(token):
    user_id = uuid4()
    app = _logout_app(_UserDb(user_id))
    with TestClient(app) as client:
        headers = _csrf(client)
        if token is not None:
            client.cookies.set(settings.AUTH_COOKIE_NAME, token)
        resp = client.post("/auth/logout", headers=headers)
    assert resp.status_code == 401


def test_logout_rejects_already_revoked_token_with_401():
    user_id = uuid4()
    state = MemoryAuthState()
    asyncio.run(state.revoke_session("jti-revoked", 300))
    app = _logout_app(_UserDb(user_id), state=state)
    token = _session_cookie(user_id, jti="jti-revoked")
    with TestClient(app) as client:
        headers = _csrf(client)
        client.cookies.set(settings.AUTH_COOKIE_NAME, token)
        resp = client.post("/auth/logout", headers=headers)
    assert resp.status_code == 401


def test_logout_returns_503_on_redis_or_db_failure():
    user_id = uuid4()

    class BrokenRevokeState(MemoryAuthState):
        async def revoke_session(self, _token_id, _ttl):
            raise OSError("redis unavailable")

    app_redis = _logout_app(_UserDb(user_id), state=BrokenRevokeState())
    token = _session_cookie(user_id, jti="jti-redis-err")
    with TestClient(app_redis) as client:
        headers = _csrf(client)
        client.cookies.set(settings.AUTH_COOKIE_NAME, token)
        assert client.post("/auth/logout", headers=headers).status_code == 503

    class BrokenDb:
        async def execute(self, _stmt):
            raise OperationalError("SELECT 1", {}, RuntimeError("db down"))

    app_db = _logout_app(BrokenDb())
    with TestClient(app_db) as client:
        headers = _csrf(client)
        client.cookies.set(settings.AUTH_COOKIE_NAME, token)
        assert client.post("/auth/logout", headers=headers).status_code == 503


def test_logout_with_dependency_override_and_no_cookie_returns_204_without_500():
    from app.dependencies import LegacySession

    state = MemoryAuthState()
    app = _logout_app(_UserDb(uuid4()), state=state)

    async def override_legacy_session():
        return LegacySession(user_id=str(uuid4()), token_id="jti-override", exp=int(datetime.now(timezone.utc).timestamp()) + 60)

    app.dependency_overrides[get_current_legacy_session] = override_legacy_session
    with TestClient(app) as client:
        headers = _csrf(client)
        resp = client.post("/auth/logout", headers=headers)
    assert resp.status_code == 204
    assert asyncio.run(state.is_session_revoked("jti-override")) is True
