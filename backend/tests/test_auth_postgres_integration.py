"""Auth HTTP flow against a dedicated disposable local PostgreSQL database.

Set HACKTRACK_TEST_DATABASE_URL to a database named
hacktrack_security_test on 127.0.0.1:55432. No other URL is accepted.
Redis is isolated in a deterministic test double here. This suite does not
verify Redis server behavior or cross-process consistency.
"""

import asyncio
import os
import secrets
import time
from urllib.parse import urlparse
from uuid import uuid4

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import Response
from fastapi.testclient import TestClient
import jwt
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.api.middleware.csrf import CSRFMiddleware
from app.api.middleware.rate_limit import AuthRateLimitMiddleware
from app.api.routes import auth, admin
from app.api.routes.auth import register
from app.auth_state import MemoryAuthState
from app.config import settings
from app.database.base import Base
from app.dependencies import get_db
from app.models.user import User
from app.schemas.user import RegisterRequest


TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    parsed_test_url = urlparse(TEST_DATABASE_URL)
    if (
        parsed_test_url.hostname not in {"127.0.0.1", "localhost"}
        or parsed_test_url.port != 55432
        or parsed_test_url.path.lstrip("/") != "hacktrack_security_test"
    ):
        raise RuntimeError("Refusing a non-isolated PostgreSQL test URL")

pytestmark = pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")


# Auth-state behavior is isolated in MemoryAuthState here. Genuine Redis tests
# live in test_redis_integration.py and are gated on HACKTRACK_TEST_REDIS_URL.


@pytest.fixture(scope="module")
def session_factory():
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)

    async def prepare():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(prepare())
    yield async_sessionmaker(engine, expire_on_commit=False)

    async def cleanup():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)
        await engine.dispose()

    asyncio.run(cleanup())


@pytest.fixture
def client(session_factory, monkeypatch):
    monkeypatch.setattr(settings, "AUTH_REGISTER_RATE_LIMIT", 1000)
    monkeypatch.setattr(settings, "AUTH_LOGIN_RATE_LIMIT", 1000)
    app = FastAPI()
    app.state.auth_state = MemoryAuthState()

    async def test_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = test_get_db
    app.add_middleware(CSRFMiddleware)
    app.add_middleware(AuthRateLimitMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:3000"],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token"],
    )
    app.include_router(auth.router)
    app.include_router(admin.router)
    with TestClient(app) as test_client:
        yield test_client


def csrf_headers(client):
    response = client.get("/auth/csrf")
    assert response.status_code == 200
    token = response.json()["csrf_token"]
    return {"Origin": "http://localhost:3000", "X-CSRF-Token": token}


def test_registration_duplicate_validation_persistence_and_session(client, session_factory):
    email = f"user-{uuid4()}@example.com"
    headers = csrf_headers(client)
    response = client.post("/auth/register", headers=headers, json={
        "name": "Test User", "email": email, "password": "valid-test-password",
    })
    assert response.status_code == 201
    body = response.json()
    assert "access_token" not in body
    assert body["user"]["email"] == email
    assert response.cookies.get(settings.AUTH_COOKIE_NAME)
    assert response.cookies.get(settings.CSRF_COOKIE_NAME)

    async def persisted_user():
        async with session_factory() as session:
            from sqlalchemy import select
            result = await session.execute(select(User).where(User.email == email))
            return result.scalar_one_or_none()

    user = asyncio.run(persisted_user())
    assert user is not None

    duplicate = client.post("/auth/register", headers=csrf_headers(client), json={
        "name": "Test User", "email": email, "password": "valid-test-password",
    })
    assert duplicate.status_code == 409

    restored = client.get("/auth/session")
    assert restored.status_code == 200
    assert restored.json()["user"]["id"] == body["user"]["id"]
    assert "access_token" not in restored.json()


def test_invalid_email_and_password_return_value_free_422(client):
    headers = csrf_headers(client)
    invalid_email = client.post("/auth/register", headers=headers, json={
        "name": "Test User", "email": "not-an-email", "password": "valid-test-password",
    })
    assert invalid_email.status_code == 422
    invalid_password = client.post("/auth/register", headers=headers, json={
        "name": "Test User", "email": f"user-{uuid4()}@example.com", "password": "short",
    })
    assert invalid_password.status_code == 422
    assert "short" not in invalid_password.text


def test_login_unknown_user_wrong_password_and_deactivated_account(client, session_factory):
    headers = csrf_headers(client)
    unknown = client.post("/auth/login", headers=headers, json={
        "email": f"missing-{uuid4()}@example.com", "password": "valid-test-password",
    })
    assert unknown.status_code == 401

    email = f"login-{uuid4()}@example.com"
    registered = client.post("/auth/register", headers=headers, json={
        "name": "Login User", "email": email, "password": "valid-test-password",
    })
    assert registered.status_code == 201
    client.cookies.clear()

    invalid = client.post("/auth/login", headers=csrf_headers(client), json={
        "email": email, "password": "wrong-test-password",
    })
    assert invalid.status_code == 401
    valid = client.post("/auth/login", headers=csrf_headers(client), json={
        "email": email, "password": "valid-test-password",
    })
    assert valid.status_code == 200
    assert "access_token" not in valid.json()
    assert valid.cookies.get(settings.AUTH_COOKIE_NAME)

    async def deactivate():
        async with session_factory() as session:
            from sqlalchemy import select
            user = (await session.execute(select(User).where(User.email == email))).scalar_one()
            user.is_active = False
            await session.commit()

    session_cookie = valid.cookies.get(settings.AUTH_COOKIE_NAME)
    csrf_cookie = valid.cookies.get(settings.CSRF_COOKIE_NAME)
    asyncio.run(deactivate())
    inactive = client.get("/auth/session", headers={
        "Cookie": f"{settings.AUTH_COOKIE_NAME}={session_cookie}; {settings.CSRF_COOKIE_NAME}={csrf_cookie}",
    })
    assert inactive.status_code == 401


def test_logout_revokes_cookie_session(client):
    email = f"logout-{uuid4()}@example.com"
    registered = client.post("/auth/register", headers=csrf_headers(client), json={
        "name": "Logout User", "email": email, "password": "valid-test-password",
    })
    assert registered.status_code == 201
    session_cookie = registered.cookies.get(settings.AUTH_COOKIE_NAME)
    csrf_cookie = registered.cookies.get(settings.CSRF_COOKIE_NAME)
    token = registered.json()["csrf_token"]

    logout = client.post("/auth/logout", headers={
        "Origin": "http://localhost:3000", "X-CSRF-Token": token,
    })
    assert logout.status_code == 204
    assert any(settings.AUTH_COOKIE_NAME.lower() in header.lower() for header in logout.headers.get_list("set-cookie"))

    after_logout = client.get("/auth/session", headers={
        "Cookie": f"{settings.AUTH_COOKIE_NAME}={session_cookie}; {settings.CSRF_COOKIE_NAME}={csrf_cookie}",
    })
    assert after_logout.status_code == 401


def test_admin_api_authorization_against_postgres(client, session_factory):
    anonymous = client.get("/admin/users")
    assert anonymous.status_code == 401

    email = f"admin-check-{uuid4()}@example.com"
    registered = client.post("/auth/register", headers=csrf_headers(client), json={
        "name": "Admin Check", "email": email, "password": "valid-test-password",
    })
    assert registered.status_code == 201
    normal_user = client.get("/admin/users")
    assert normal_user.status_code == 403

    async def promote():
        async with session_factory() as session:
            from sqlalchemy import select
            user = (await session.execute(select(User).where(User.email == email))).scalar_one()
            user.role = "admin"
            await session.commit()

    asyncio.run(promote())
    allowed = client.get("/admin/users?page=1&limit=10")
    assert allowed.status_code == 200
    body = allowed.json()
    assert body["total"] >= 1
    assert any(item["email"] == email for item in body["data"])
    assert "hashed_password" not in allowed.text
    assert "valid-test-password" not in allowed.text


def test_concurrent_duplicate_registration_has_one_winner(session_factory):
    email = f"race-{uuid4()}@example.com"

    async def run():
        async def attempt(candidate_email: str):
            async with session_factory() as session:
                body = RegisterRequest(name="Race User", email=candidate_email, password="valid-test-password")
                try:
                    await register(body, Response(), session)
                    return 201
                except HTTPException as error:
                    return error.status_code

        return await asyncio.gather(attempt(email), attempt(email.upper()))

    assert sorted(asyncio.run(run())) == [201, 409]


def test_expired_and_invalid_session_cookies_are_rejected(client):
    expired = jwt.encode({
        "sub": str(uuid4()), "jti": secrets.token_urlsafe(12),
        "exp": int(time.time()) - 60,
    }, settings.jwt_secret, algorithm=settings.ALGORITHM)
    expired_response = client.get("/auth/session", headers={
        "Cookie": f"{settings.AUTH_COOKIE_NAME}={expired}",
    })
    invalid_response = client.get("/auth/session", headers={
        "Cookie": f"{settings.AUTH_COOKIE_NAME}=invalid-value",
    })
    assert expired_response.status_code == invalid_response.status_code == 401
