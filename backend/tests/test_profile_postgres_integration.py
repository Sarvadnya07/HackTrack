"""Self-service profile HTTP checks against the isolated loopback PostgreSQL database."""

import asyncio
import os
from datetime import datetime
from urllib.parse import urlparse
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import settings
from app.database.base import Base
from app.dependencies import get_db
from app.main import create_app
from app.models.admin_audit import AdminAuditLog  # noqa: F401
from app.models.event import Event  # noqa: F401
from app.models.user import User
from app.schemas.user import UserUpdate

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    parsed = urlparse(TEST_DATABASE_URL)
    if (
        parsed.hostname not in {"127.0.0.1", "localhost"}
        or parsed.port != 55432
        or parsed.path.lstrip("/") != "hacktrack_security_test"
    ):
        raise RuntimeError("Refusing a non-isolated PostgreSQL test URL")

pytestmark = pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")


@pytest.fixture(scope="module")
def session_factory():
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)

    async def setup():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(setup())
    yield async_sessionmaker(engine, expire_on_commit=False)

    async def teardown():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)
        await engine.dispose()

    asyncio.run(teardown())


@pytest.fixture
def client(session_factory, monkeypatch):
    monkeypatch.setattr(settings, "AUTH_STATE_BACKEND", "memory")
    monkeypatch.setattr(settings, "AUTH_DEV_MEMORY_SINGLE_PROCESS", True)
    monkeypatch.setattr(settings, "AUTH_DEV_MEMORY_SINGLE_WORKER", True)
    monkeypatch.setattr(settings, "DEBUG", True)
    monkeypatch.setattr(settings, "HOST", "127.0.0.1")
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", ["http://localhost:3000"])
    monkeypatch.setattr(settings, "AUTH_REGISTER_RATE_LIMIT", 1000)
    monkeypatch.setattr(settings, "AUTH_LOGIN_RATE_LIMIT", 1000)
    app = create_app()

    async def test_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = test_get_db
    with TestClient(app) as test_client:
        yield test_client


def cookie_headers(cookies: dict[str, str], *, csrf: bool = False) -> dict[str, str]:
    headers = {
        "Cookie": (
            f"{settings.AUTH_COOKIE_NAME}={cookies['session']}; "
            f"{settings.CSRF_COOKIE_NAME}={cookies['csrf']}"
        )
    }
    if csrf:
        headers["Origin"] = "http://localhost:3000"
        headers["X-CSRF-Token"] = cookies["csrf"]
    return headers


def register(client: TestClient, name: str, prefix: str = "profile") -> tuple[dict[str, str], dict]:
    client.cookies.clear()
    csrf_response = client.get("/auth/csrf")
    assert csrf_response.status_code == 200
    token = csrf_response.json()["csrf_token"]
    email = f"{prefix}-{uuid4()}@example.com"
    response = client.post(
        "/auth/register",
        headers={"Origin": "http://localhost:3000", "X-CSRF-Token": token},
        json={"name": name, "email": email, "password": "valid-test-password"},
    )
    assert response.status_code == 201
    cookies = {
        "session": client.cookies.get(settings.AUTH_COOKIE_NAME),
        "csrf": client.cookies.get(settings.CSRF_COOKIE_NAME),
    }
    assert cookies["session"] and cookies["csrf"]
    client.cookies.clear()
    return cookies, response.json()["user"]


def login(client: TestClient, email: str, password: str = "valid-test-password") -> dict[str, str]:
    client.cookies.clear()
    csrf = client.get("/auth/csrf").json()["csrf_token"]
    response = client.post(
        "/auth/login",
        headers={"Origin": "http://localhost:3000", "X-CSRF-Token": csrf},
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    cookies = {
        "session": client.cookies.get(settings.AUTH_COOKIE_NAME),
        "csrf": client.cookies.get(settings.CSRF_COOKIE_NAME),
    }
    client.cookies.clear()
    return cookies


def read_db_user(session_factory, user_id: str) -> User | None:
    async def load():
        async with session_factory() as session:
            return await session.get(User, user_id)
    return asyncio.run(load())


def test_profile_requires_authentication_and_csrf(client):
    assert client.get("/users/me").status_code == 401
    assert client.patch("/users/me", json={"bio": "x"}).status_code == 403

    cookies, _ = register(client, "Anonymous Check")
    # Session cookie present but CSRF token missing.
    missing_csrf = client.patch(
        "/users/me",
        headers={**cookie_headers(cookies), "Origin": "http://localhost:3000"},
        json={"bio": "x"},
    )
    assert missing_csrf.status_code == 403
    assert missing_csrf.json()["detail"] == "CSRF validation failed"

    wrong_origin = cookie_headers(cookies, csrf=True)
    wrong_origin["Origin"] = "https://evil.example"
    assert client.patch("/users/me", headers=wrong_origin, json={"bio": "x"}).status_code == 403


def test_profile_retrieval_and_update_persist_without_privilege_changes(client, session_factory):
    cookies, registered = register(client, "Initial Profile Name")
    response = client.get("/users/me", headers=cookie_headers(cookies))
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    profile = response.json()
    assert profile["id"] == registered["id"]
    assert profile["name"] == "Initial Profile Name"
    assert profile["email"] == registered["email"]
    assert profile["role"] == "user"
    assert profile["is_active"] is True
    assert profile["is_verified"] is False
    assert profile["bio"] is None
    assert profile["college"] is None
    assert profile["city"] is None
    assert profile["github_url"] is None
    assert profile["linkedin_url"] is None
    assert profile["avatar_url"] is None
    assert profile["skills"] == []
    assert "hashed_password" not in profile
    assert "valid-test-password" not in response.text

    update_payload = {
        "name": "  Updated   Profile Name ",
        "bio": "Line one\nLine two",
        "college": "Test College",
        "city": " Pune ",
        "skills": [" Python ", "python", "FastAPI"],
        "avatar_url": "https://example.com/avatar.png",
        "github_url": "https://github.com/example",
        "linkedin_url": "https://linkedin.com/in/example",
    }
    updated = client.patch("/users/me", headers=cookie_headers(cookies, csrf=True), json=update_payload)
    assert updated.status_code == 200
    assert updated.headers["cache-control"] == "no-store"
    body = updated.json()
    assert body["name"] == "Updated Profile Name"
    assert body["bio"] == "Line one\nLine two"
    assert body["college"] == "Test College"
    assert body["city"] == "Pune"
    assert body["skills"] == ["Python", "FastAPI"]
    assert body["avatar_url"] == "https://example.com/avatar.png"
    assert body["github_url"] == "https://github.com/example"
    assert body["linkedin_url"] == "https://linkedin.com/in/example"
    assert body["email"] == registered["email"]
    assert body["role"] == "user"
    assert "hashed_password" not in body

    fresh_read = client.get("/users/me", headers=cookie_headers(cookies))
    assert fresh_read.status_code == 200
    assert fresh_read.json()["bio"] == "Line one\nLine two"
    assert fresh_read.json()["skills"] == ["Python", "FastAPI"]

    saved = read_db_user(session_factory, registered["id"])
    assert saved is not None
    assert saved.name == "Updated Profile Name"
    assert saved.college == "Test College"
    assert saved.city == "Pune"
    assert saved.github_url == "https://github.com/example"
    assert saved.linkedin_url == "https://linkedin.com/in/example"
    assert saved.skills == ["Python", "FastAPI"]
    assert saved.role == "user"
    assert saved.is_active is True
    assert saved.is_verified is False
    assert saved.email == registered["email"]

    # Clearing optional fields with null persists as null and leaves other fields intact.
    cleared = client.patch(
        "/users/me",
        headers=cookie_headers(cookies, csrf=True),
        json={"bio": None, "github_url": "", "skills": None},
    )
    assert cleared.status_code == 200
    assert cleared.json()["bio"] is None
    assert cleared.json()["github_url"] is None
    assert cleared.json()["skills"] == []
    assert cleared.json()["college"] == "Test College"

    # Persistence after a brand-new login session.
    new_cookies = login(client, registered["email"])
    after_login = client.get("/users/me", headers=cookie_headers(new_cookies))
    assert after_login.status_code == 200
    assert after_login.json()["name"] == "Updated Profile Name"
    assert after_login.json()["city"] == "Pune"


def test_two_users_have_isolated_profiles_and_ownership(client, session_factory):
    cookies_a, user_a = register(client, "User A Profile", prefix="user-a")
    cookies_b, user_b = register(client, "User B Profile", prefix="user-b")
    assert user_a["id"] != user_b["id"]

    update_a = client.patch(
        "/users/me", headers=cookie_headers(cookies_a, csrf=True), json={"bio": "Only A bio", "city": "Pune"}
    )
    assert update_a.status_code == 200
    update_b = client.patch(
        "/users/me", headers=cookie_headers(cookies_b, csrf=True), json={"bio": "Only B bio", "city": "Mumbai"}
    )
    assert update_b.status_code == 200

    profile_a = client.get("/users/me", headers=cookie_headers(cookies_a)).json()
    profile_b = client.get("/users/me", headers=cookie_headers(cookies_b)).json()
    assert profile_a["id"] == user_a["id"] and profile_a["bio"] == "Only A bio" and profile_a["city"] == "Pune"
    assert profile_b["id"] == user_b["id"] and profile_b["bio"] == "Only B bio" and profile_b["city"] == "Mumbai"

    # No user identifier is accepted from the client to target another account.
    assert client.get(f"/users/{user_a['id']}", headers=cookie_headers(cookies_b)).status_code in {404, 405}
    assert client.patch(
        f"/users/{user_a['id']}", headers=cookie_headers(cookies_b, csrf=True), json={"bio": "hijack"}
    ).status_code in {404, 405}
    for client_supplied in ({"id": user_a["id"]}, {"user_id": user_a["id"]}):
        rejected = client.patch("/users/me", headers=cookie_headers(cookies_b, csrf=True), json=client_supplied)
        assert rejected.status_code == 422

    saved_a = read_db_user(session_factory, user_a["id"])
    saved_b = read_db_user(session_factory, user_b["id"])
    assert saved_a.bio == "Only A bio" and saved_a.city == "Pune"
    assert saved_b.bio == "Only B bio" and saved_b.city == "Mumbai"


@pytest.mark.parametrize("payload", [
    {"role": "admin"},
    {"role": "super_admin"},
    {"is_active": False},
    {"is_verified": True},
    {"email": "changed@example.com"},
    {"hashed_password": "forged-hash"},
    {"id": "00000000-0000-0000-0000-000000000001"},
    {"user_id": "00000000-0000-0000-0000-000000000001"},
    {"talent_percentile": 100.0},
    {"resume_score": 100},
    {"permissions": ["admin:users:read"]},
])
def test_attempts_to_change_privileged_fields_are_rejected_without_database_change(client, session_factory, payload):
    cookies, registered = register(client, "Privilege User", prefix="priv")
    response = client.patch("/users/me", headers=cookie_headers(cookies, csrf=True), json=payload)
    assert response.status_code == 422
    assert response.json()["detail"] == "Invalid request data"
    saved = read_db_user(session_factory, registered["id"])
    assert saved.role == "user"
    assert saved.is_active is True
    assert saved.is_verified is False
    assert saved.email == registered["email"]
    assert saved.hashed_password != "forged-hash"


def test_invalid_profile_input_is_rejected_without_database_change(client, session_factory):
    cookies, registered = register(client, "Validation User", prefix="invalid")
    before = read_db_user(session_factory, registered["id"])
    invalid_payloads = [
        {"name": "A"},
        {"name": None},
        {"name": "x" * 101},
        {"bio": "x" * 2001},
        {"college": "x" * 256},
        {"city": "x" * 121},
        {"avatar_url": "javascript:alert(1)"},
        {"github_url": "data:text/html,hello"},
        {"linkedin_url": "ftp://example.com/profile"},
        {"skills": ["Python"] * 51},
        {"skills": ["x" * 51]},
        {"skills": [""]},
        {"skills": "Python"},
        {"unknown": "field"},
    ]
    for payload in invalid_payloads:
        response = client.patch("/users/me", headers=cookie_headers(cookies, csrf=True), json=payload)
        assert response.status_code == 422, payload
        assert response.json()["detail"] == "Invalid request data"
        assert "javascript:alert" not in response.text
        assert "data:text/html" not in response.text
    after = read_db_user(session_factory, registered["id"])
    assert after.name == before.name
    assert after.bio is None
    assert after.skills == []

    malformed = client.patch(
        "/users/me",
        headers={**cookie_headers(cookies, csrf=True), "Content-Type": "application/json"},
        content="{not-json",
    )
    assert malformed.status_code == 422


def test_no_op_profile_update_does_not_change_updated_at(client, session_factory):
    cookies, registered = register(client, "No Op User", prefix="noop")
    first = client.patch(
        "/users/me", headers=cookie_headers(cookies, csrf=True),
        json={"bio": "Stable bio", "city": "Pune", "skills": ["Python"]},
    )
    assert first.status_code == 200
    before = read_db_user(session_factory, registered["id"])
    before_updated = before.updated_at

    same = client.patch(
        "/users/me", headers=cookie_headers(cookies, csrf=True),
        json={"name": "No Op User", "bio": "Stable bio", "city": "Pune", "skills": ["Python"]},
    )
    assert same.status_code == 200
    assert same.json()["bio"] == "Stable bio"

    after = read_db_user(session_factory, registered["id"])
    assert after.updated_at == before_updated
    assert isinstance(after.updated_at, datetime)

    empty = client.patch("/users/me", headers=cookie_headers(cookies, csrf=True), json={})
    assert empty.status_code == 200
    assert read_db_user(session_factory, registered["id"]).updated_at == before_updated


def test_deactivated_and_revoked_accounts_cannot_read_or_update_profile(client, session_factory):
    cookies, registered = register(client, "Deactivated User", prefix="deactivated")
    profile_update = client.patch(
        "/users/me", headers=cookie_headers(cookies, csrf=True), json={"bio": "Before deactivation"}
    )
    assert profile_update.status_code == 200

    async def deactivate():
        async with session_factory() as session:
            user = await session.get(User, registered["id"])
            user.is_active = False
            await session.commit()

    asyncio.run(deactivate())
    assert client.get("/users/me", headers=cookie_headers(cookies)).status_code == 401
    blocked_update = client.patch(
        "/users/me", headers=cookie_headers(cookies, csrf=True), json={"bio": "After deactivation"}
    )
    assert blocked_update.status_code == 401
    assert read_db_user(session_factory, registered["id"]).bio == "Before deactivation"

    # Revoked session after logout cannot be reused against profile endpoints.
    cookies_2, registered_2 = register(client, "Logout User", prefix="logout-profile")
    logout = client.post("/auth/logout", headers=cookie_headers(cookies_2, csrf=True))
    assert logout.status_code == 204
    assert client.get("/users/me", headers=cookie_headers(cookies_2)).status_code == 401
    assert client.patch(
        "/users/me", headers=cookie_headers(cookies_2, csrf=True), json={"bio": "revoked"}
    ).status_code == 401
    assert read_db_user(session_factory, registered_2["id"]).bio is None
