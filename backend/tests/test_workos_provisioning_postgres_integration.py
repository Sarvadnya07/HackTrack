"""WorkOS provisioning, explicit linking and unified route authorization tests.

Runs against the isolated loopback PostgreSQL test database. WorkOS tokens are
synthetic objects supplied by a local token-service double; no hosted WorkOS
call is made here.
"""

from __future__ import annotations

import asyncio
import os
import secrets
import time
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse
from uuid import UUID, uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import settings
from app.database.base import Base
from app.dependencies import get_db
from app.main import create_app
from app.models.admin_audit import AdminAuditLog  # noqa: F401 - register metadata for cleanup
from app.models.event import Event
from app.models.saved_event import SavedEvent
from app.models.user import User
from app.models.user_identity import UserIdentity
from app.models.workos_linking_intent import WorkOSLinkingIntent
from app.services.auth.provisioning import (
    ProvisioningError,
    create_linking_intent,
    link_workos_to_existing_user,
    provision_new_user_from_workos,
)
from app.services.auth.token_service import (
    VerifiedWorkOSIdentity,
    WorkOSVerificationError,
)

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

ISSUER = "https://api.workos.com/"
CLIENT_ID = "client_syntheticstagingtest"
ORIGIN = "http://localhost:3000"


def verified(subject, *, email=None, email_verified=False, name=None):
    now = int(time.time())
    return VerifiedWorkOSIdentity(
        subject=subject,
        issuer=ISSUER,
        client_id=CLIENT_ID,
        session_id="session_" + subject,
        issued_at=now,
        expires_at=now + 600,
        authenticated_at=now,
        scopes=frozenset({"openid"}),
        email=email,
        email_verified=email_verified,
        name=name,
    )


class StubTokenService:
    def __init__(self):
        self.identities: dict[str, VerifiedWorkOSIdentity] = {}

    async def verify_access_token(self, token: str) -> VerifiedWorkOSIdentity:
        identity = self.identities.get(token)
        if identity is None:
            raise WorkOSVerificationError("invalid token", code="workos_invalid_token")
        return identity

    async def close(self):
        return None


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


@pytest.fixture(autouse=True)
def clean_tables(session_factory):
    async def clear():
        async with session_factory() as session:
            await session.execute(delete(WorkOSLinkingIntent))
            await session.execute(delete(UserIdentity))
            await session.execute(delete(SavedEvent))
            await session.execute(delete(Event))
            await session.execute(delete(User))
            await session.commit()

    asyncio.run(clear())
    yield


@pytest.fixture
def stub_tokens(monkeypatch):
    import app.dependencies as dependencies

    stub = StubTokenService()
    monkeypatch.setattr(dependencies, "_token_service", stub)
    return stub


@pytest.fixture
def client(session_factory, stub_tokens, monkeypatch):
    monkeypatch.setattr(settings, "AUTH_STATE_BACKEND", "memory")
    monkeypatch.setattr(settings, "AUTH_DEV_MEMORY_SINGLE_PROCESS", True)
    monkeypatch.setattr(settings, "AUTH_DEV_MEMORY_SINGLE_WORKER", True)
    monkeypatch.setattr(settings, "DEBUG", True)
    monkeypatch.setattr(settings, "HOST", "127.0.0.1")
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", [ORIGIN])
    monkeypatch.setattr(settings, "AUTH_REGISTER_RATE_LIMIT", 1000)
    monkeypatch.setattr(settings, "AUTH_LOGIN_RATE_LIMIT", 1000)
    monkeypatch.setattr(settings, "WORKOS_AUTH_MODE", "parallel")
    monkeypatch.setattr(settings, "WORKOS_CLIENT_ID", CLIENT_ID)
    monkeypatch.setattr(settings, "WORKOS_ISSUER", ISSUER)
    monkeypatch.setattr(settings, "WORKOS_MANAGEMENT_API_KEY", None)
    app = create_app()

    async def test_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = test_get_db
    with TestClient(app) as test_client:
        yield test_client


def register(client: TestClient, *, prefix: str = "legacy") -> tuple[dict[str, str], dict]:
    client.cookies.clear()
    csrf = client.get("/auth/csrf").json()["csrf_token"]
    email = f"{prefix}-{uuid4()}@example.com"
    response = client.post(
        "/auth/register",
        headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
        json={"name": "Legacy User", "email": email, "password": "valid-test-password"},
    )
    assert response.status_code == 201
    cookies = {
        "session": client.cookies.get(settings.AUTH_COOKIE_NAME),
        "csrf": client.cookies.get(settings.CSRF_COOKIE_NAME),
    }
    assert cookies["session"] and cookies["csrf"]
    client.cookies.clear()
    return cookies, response.json()["user"]


def cookie_headers(cookies: dict[str, str], *, csrf: bool = False) -> dict[str, str]:
    headers = {
        "Cookie": (
            f"{settings.AUTH_COOKIE_NAME}={cookies['session']}; "
            f"{settings.CSRF_COOKIE_NAME}={cookies['csrf']}"
        )
    }
    if csrf:
        headers["Origin"] = ORIGIN
        headers["X-CSRF-Token"] = cookies["csrf"]
    return headers


def bearer(token: str, *, origin: bool = False) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {token}"}
    if origin:
        headers["Origin"] = ORIGIN
    return headers


def seed_event(session_factory) -> UUID:
    event_id = uuid4()

    async def seed():
        async with session_factory() as session:
            session.add(Event(
                id=event_id,
                title="WorkOS Test Event",
                description="Event for WorkOS integration tests.",
                category="Hackathon",
                event_type="hackathon",
                city="Pune",
                difficulty="beginner",
                start_date=date(2027, 1, 10),
                end_date=date(2027, 1, 12),
                timezone="UTC",
                format="offline",
                legacy_status="legacy",
                status="published",
                tags=[],
                required_skills=[],
            ))
            await session.commit()

    asyncio.run(seed())
    return event_id


def test_new_workos_user_is_provisioned_and_can_use_protected_routes(client, stub_tokens, session_factory):
    identity = verified(
        "user_new_1",
        email="New.WorkOS@Example.com",
        email_verified=True,
        name="New WorkOS User",
    )
    stub_tokens.identities["token-new"] = identity

    response = client.post("/auth/workos/resolve", headers=bearer("token-new", origin=True))
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "authenticated"
    assert body["new_account"] is True
    assert body["user"]["email"] == "new.workos@example.com"
    assert body["user"]["role"] == "user"
    assert "hashed_password" not in response.text
    assert "token-new" not in response.text

    user_id = body["user"]["id"]
    assert body["user"]["id"]

    async def persisted():
        async with session_factory() as session:
            users = (await session.execute(select(User).where(User.id == UUID(user_id)))).scalar_one()
            identities = (
                await session.execute(select(UserIdentity).where(UserIdentity.user_id == UUID(user_id)))
            ).scalars().all()
            count = (await session.execute(select(func.count()).select_from(User))).scalar_one()
            return users, identities, count

    user, identities, count = asyncio.run(persisted())
    assert user.hashed_password is None
    assert user.role == "user"
    assert len(identities) == 1
    assert identities[0].provider == "workos"
    assert identities[0].provider_subject == "user_new_1"
    assert count == 1

    # Repeated resolve is idempotent and creates no duplicate user.
    repeat = client.post("/auth/workos/resolve", headers=bearer("token-new", origin=True))
    assert repeat.status_code == 200
    assert repeat.json()["user"]["id"] == user_id
    assert repeat.json().get("new_account") is not True

    async def user_count():
        async with session_factory() as session:
            return (await session.execute(select(func.count()).select_from(User))).scalar_one()

    assert asyncio.run(user_count()) == 1

    me = client.get("/users/me", headers=bearer("token-new"))
    assert me.status_code == 200
    assert me.json()["id"] == user_id

    session = client.get("/auth/session", headers=bearer("token-new"))
    assert session.status_code == 200
    assert session.json()["user"]["id"] == user_id
    assert session.json()["csrf_token"]
    assert "access_token" not in session.text

    recs = client.get("/recommendations", headers=bearer("token-new"))
    assert recs.status_code == 200

    event_id = seed_event(session_factory)
    saved = client.post(
        f"/users/me/saved-events/{event_id}",
        headers=bearer("token-new", origin=True),
    )
    assert saved.status_code == 201, saved.text
    listed = client.get("/users/me/saved-events", headers=bearer("token-new"))
    assert listed.status_code == 200
    assert any(item["event"]["id"] == str(event_id) for item in listed.json()["data"])
    removed = client.delete(
        f"/users/me/saved-events/{event_id}",
        headers=bearer("token-new", origin=True),
    )
    assert removed.status_code == 204

    admin = client.get("/admin/users", headers=bearer("token-new"))
    assert admin.status_code == 403


def test_existing_email_collision_requires_explicit_linking(client, stub_tokens, session_factory):
    _cookies, legacy_user = register(client, prefix="collision")
    stub_tokens.identities["token-collision"] = verified(
        "user_collision_1",
        email=legacy_user["email"],
        email_verified=True,
        name="Collision User",
    )

    response = client.post("/auth/workos/resolve", headers=bearer("token-collision", origin=True))
    assert response.status_code == 409
    body = response.json()
    assert body["code"] == "workos_link_required"
    assert "existing HackTrack account uses this email" in body["detail"]

    async def state():
        async with session_factory() as session:
            identities = (await session.execute(select(UserIdentity))).scalars().all()
            users = (await session.execute(select(User))).scalars().all()
            return identities, users

    identities, users = asyncio.run(state())
    assert identities == []
    assert len(users) == 1
    assert users[0].id == UUID(legacy_user["id"])
    assert users[0].hashed_password


def test_explicit_link_flow_preserves_account_and_rejects_replay(client, stub_tokens, session_factory):
    cookies, legacy_user = register(client, prefix="link")
    event_id = seed_event(session_factory)
    client.cookies.clear()
    saved = client.post(
        f"/users/me/saved-events/{event_id}",
        headers={**cookie_headers(cookies, csrf=True)},
    )
    assert saved.status_code == 201
    stub_tokens.identities["token-link"] = verified(
        "user_link_1", email=legacy_user["email"], email_verified=True, name="Linked User"
    )

    start = client.post(
        "/auth/workos/link/start",
        headers=cookie_headers(cookies, csrf=True),
    )
    assert start.status_code == 200, start.text
    intent = start.json()["intent"]

    async def intent_state():
        async with session_factory() as session:
            rows = (await session.execute(select(WorkOSLinkingIntent))).scalars().all()
            return rows

    rows = asyncio.run(intent_state())
    assert len(rows) == 1
    assert rows[0].token_hash != intent
    assert len(rows[0].token_hash) == 64
    assert rows[0].user_id == UUID(legacy_user["id"])

    complete = client.post(
        "/auth/workos/link/complete",
        headers=bearer("token-link", origin=True),
        json={"intent": intent},
    )
    assert complete.status_code == 200, complete.text
    assert complete.json()["status"] == "linked"
    assert complete.json()["user"]["id"] == legacy_user["id"]

    async def user_state():
        async with session_factory() as session:
            user = (await session.execute(select(User).where(User.id == UUID(legacy_user["id"])))).scalar_one()
            identity = (
                await session.execute(select(UserIdentity).where(UserIdentity.provider_subject == "user_link_1"))
            ).scalar_one()
            saved_rows = (await session.execute(select(SavedEvent).where(SavedEvent.user_id == user.id))).scalars().all()
            return user, identity, saved_rows

    user, identity, saved_rows = asyncio.run(user_state())
    assert user.id == UUID(legacy_user["id"])
    assert user.role == "user"
    assert user.hashed_password is not None
    assert identity.user_id == user.id
    assert len(saved_rows) == 1

    # The linked WorkOS token authenticates against protected routes and keeps saved events.
    me = client.get("/users/me", headers=bearer("token-link"))
    assert me.status_code == 200
    assert me.json()["id"] == legacy_user["id"]
    listed = client.get("/users/me/saved-events", headers=bearer("token-link"))
    assert listed.status_code == 200
    assert len(listed.json()["data"]) == 1

    # Replay of the consumed intent is rejected.
    replay = client.post(
        "/auth/workos/link/complete",
        headers=bearer("token-link", origin=True),
        json={"intent": intent},
    )
    assert replay.status_code == 401
    assert replay.json()["code"] == "linking_invalid_intent"

    # Cross-user linking is rejected: subject is already linked to the first account.
    other_cookies, _other_user = register(client, prefix="cross")
    other_start = client.post(
        "/auth/workos/link/start",
        headers=cookie_headers(other_cookies, csrf=True),
    )
    assert other_start.status_code == 200
    cross = client.post(
        "/auth/workos/link/complete",
        headers=bearer("token-link", origin=True),
        json={"intent": other_start.json()["intent"]},
    )
    assert cross.status_code == 409
    assert cross.json()["code"] == "linking_subject_already_linked"


def test_link_start_requires_recent_legacy_reauthentication(client):
    cookies, legacy_user = register(client, prefix="reauth")
    old_token = jwt.encode(
        {
            "sub": legacy_user["id"],
            "jti": secrets.token_urlsafe(16),
            "iat": int(time.time()) - 3600,
            "exp": int(time.time()) + 300,
        },
        settings.jwt_secret,
        algorithm=settings.ALGORITHM,
    )
    old_headers = {
        "Cookie": f"{settings.AUTH_COOKIE_NAME}={old_token}; {settings.CSRF_COOKIE_NAME}={cookies['csrf']}",
        "Origin": ORIGIN,
        "X-CSRF-Token": cookies["csrf"],
    }
    stale = client.post("/auth/workos/link/start", headers=old_headers)
    assert stale.status_code == 401
    assert stale.json()["code"] == "workos_reauth_required"

    anonymous = client.post(
        "/auth/workos/link/start",
        headers={"Origin": ORIGIN},
    )
    assert anonymous.status_code == 401


def test_invalid_bearer_never_falls_back_to_legacy_cookie(client):
    cookies, _legacy_user = register(client, prefix="nofallback")
    response = client.get(
        "/users/me",
        headers={**cookie_headers(cookies), "Authorization": "Bearer definitely-invalid"},
    )
    assert response.status_code == 401


def test_inactive_workos_account_is_rejected(client, stub_tokens, session_factory):
    stub_tokens.identities["token-inactive"] = verified(
        "user_inactive_1", email="inactive@example.com", email_verified=True, name="Inactive"
    )
    first = client.post("/auth/workos/resolve", headers=bearer("token-inactive", origin=True))
    assert first.status_code == 200
    user_id = UUID(first.json()["user"]["id"])

    async def deactivate():
        async with session_factory() as session:
            await session.execute(update(User).where(User.id == user_id).values(is_active=False))
            await session.commit()

    asyncio.run(deactivate())
    resolve = client.post("/auth/workos/resolve", headers=bearer("token-inactive", origin=True))
    assert resolve.status_code == 403
    assert resolve.json()["code"] == "workos_account_inactive"
    me = client.get("/users/me", headers=bearer("token-inactive"))
    assert me.status_code == 401


def test_provisioning_rejects_unverified_or_missing_email_without_fake_account(client, session_factory):
    async def run():
        async with session_factory() as session:
            with pytest.raises(ProvisioningError) as unverified:
                await provision_new_user_from_workos(
                    session,
                    verified("user_unverified", email="unverified@example.com", email_verified=False),
                    "unverified@example.com",
                    "Unverified",
                    email_verified=False,
                )
            assert unverified.value.code == "workos_email_unverified"
            with pytest.raises(ProvisioningError) as missing:
                await provision_new_user_from_workos(
                    session, verified("user_no_email"), None, "No Email", email_verified=False
                )
            assert missing.value.code == "workos_profile_unavailable"
            users = (await session.execute(select(User))).scalars().all()
            return users

    users = asyncio.run(run())
    assert users == []


def test_linking_intent_expiry_alternate_identity_and_concurrent_consume(session_factory):
    async def run():
        async with session_factory() as session:
            local = User(
                id=uuid4(), name="Local User", email=f"local-{uuid4()}@example.com",
                hashed_password="hash", skills=[], role="user", is_active=True,
            )
            session.add(local)
            await session.commit()

            # Expired intent.
            raw = await create_linking_intent(session, local.id, ttl_seconds=30)
            await session.execute(
                update(WorkOSLinkingIntent)
                .where(WorkOSLinkingIntent.user_id == local.id)
                .values(expires_at=datetime.now(timezone.utc) - timedelta(seconds=1))
            )
            await session.commit()
            with pytest.raises(ProvisioningError) as expired:
                await link_workos_to_existing_user(session, verified("subject_expired"), raw)
            assert expired.value.code == "linking_expired_intent"

            # Existing different WorkOS identity on the local account.
            session.add(UserIdentity(user_id=local.id, provider="workos", provider_subject="subject_existing"))
            await session.commit()
            raw2 = await create_linking_intent(session, local.id, ttl_seconds=60)
            with pytest.raises(ProvisioningError) as alternate:
                await link_workos_to_existing_user(session, verified("subject_different"), raw2)
            assert alternate.value.code == "linking_user_alternate_identity"

            # Unknown intent.
            with pytest.raises(ProvisioningError) as unknown:
                await link_workos_to_existing_user(session, verified("subject_unknown"), "not-a-real-intent")
            assert unknown.value.code == "linking_invalid_intent"

            # Concurrent single-use consume.
            other = User(
                id=uuid4(), name="Concurrent User", email=f"concurrent-{uuid4()}@example.com",
                hashed_password="hash", skills=[], role="user", is_active=True,
            )
            session.add(other)
            await session.commit()
            raw3 = await create_linking_intent(session, other.id, ttl_seconds=60)

            identity = verified("subject_concurrent")

            async def attempt():
                async with session_factory() as own_session:
                    try:
                        await link_workos_to_existing_user(own_session, identity, raw3)
                        return "ok"
                    except ProvisioningError as error:
                        return error.code

            results = await asyncio.gather(attempt(), attempt())
            return results

    results = asyncio.run(run())
    assert results.count("ok") == 1
    assert any(code != "ok" for code in results)
