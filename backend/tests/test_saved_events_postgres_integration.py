"""Saved-events HTTP, security and persistence checks against disposable PostgreSQL."""

import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse
from uuid import UUID, uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import settings
from app.database.base import Base
from app.dependencies import get_db
from app.main import create_app
from app.models.admin_audit import AdminAuditLog  # noqa: F401
from app.models.event import Event
from app.models.saved_event import SavedEvent
from app.models.user import User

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


@pytest.fixture(autouse=True)
def clear_saved_data(session_factory):
    async def clear():
        async with session_factory() as session:
            await session.execute(delete(SavedEvent))
            await session.execute(delete(Event))
            await session.commit()

    asyncio.run(clear())
    yield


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


def register(client: TestClient, name: str, prefix: str = "saved") -> tuple[dict[str, str], dict]:
    client.cookies.clear()
    csrf = client.get("/auth/csrf").json()["csrf_token"]
    email = f"{prefix}-{uuid4()}@example.com"
    response = client.post(
        "/auth/register",
        headers={"Origin": "http://localhost:3000", "X-CSRF-Token": csrf},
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


def seed_event(
    session_factory,
    *,
    title: str,
    status: str = "published",
    category: str = "Hackathon",
    event_type: str = "hackathon",
    city: str = "Pune",
    difficulty: str = "beginner",
    start_date: date | None = date(2027, 1, 10),
    end_date: date | None = date(2027, 1, 12),
    description: str | None = "Saved events test event.",
) -> UUID:
    event_id = uuid4()

    async def seed():
        async with session_factory() as session:
            session.add(Event(
                id=event_id,
                title=title,
                description=description,
                category=category,
                event_type=event_type,
                city=city,
                difficulty=difficulty,
                start_date=start_date,
                end_date=end_date,
                timezone="UTC",
                format="offline",
                legacy_status="legacy",
                status=status,
                tags=[],
                required_skills=[],
            ))
            await session.commit()

    asyncio.run(seed())
    return event_id


def read_saved_rows(session_factory, user_id: str | None = None) -> list[SavedEvent]:
    async def load():
        async with session_factory() as session:
            statement = select(SavedEvent)
            if user_id:
                statement = statement.where(SavedEvent.user_id == UUID(user_id))
            return list((await session.execute(statement)).scalars().all())

    return asyncio.run(load())


def set_event_status(session_factory, event_id: UUID, status: str) -> None:
    async def update():
        async with session_factory() as session:
            event = await session.get(Event, event_id)
            event.status = status
            await session.commit()

    asyncio.run(update())


def set_saved_timestamps(session_factory, rows: list[tuple[UUID, UUID, datetime]]) -> None:
    async def update():
        async with session_factory() as session:
            for user_id, event_id, created_at in rows:
                row = (await session.execute(
                    select(SavedEvent).where(
                        SavedEvent.user_id == user_id,
                        SavedEvent.event_id == event_id,
                    )
                )).scalar_one()
                row.created_at = created_at
                row.updated_at = created_at
            await session.commit()

    asyncio.run(update())


def test_saved_events_require_authentication_csrf_and_allowed_origin(client):
    cookies, _ = register(client, "Security User", prefix="saved-auth")
    csrf = cookies["csrf"]

    assert client.get("/users/me/saved-events").status_code == 401
    anon_headers = {"Origin": "http://localhost:3000", "X-CSRF-Token": csrf}
    assert client.post("/users/me/saved-events/00000000-0000-0000-0000-000000000001", headers=anon_headers).status_code == 401
    assert client.delete("/users/me/saved-events/00000000-0000-0000-0000-000000000001", headers=anon_headers).status_code == 401

    missing_csrf = client.post(
        "/users/me/saved-events/00000000-0000-0000-0000-000000000001",
        headers={**cookie_headers(cookies), "Origin": "http://localhost:3000"},
    )
    assert missing_csrf.status_code == 403
    assert missing_csrf.json()["detail"] == "CSRF validation failed"

    wrong_origin = cookie_headers(cookies, csrf=True)
    wrong_origin["Origin"] = "https://evil.example"
    rejected_origin = client.post(
        "/users/me/saved-events/00000000-0000-0000-0000-000000000001",
        headers=wrong_origin,
    )
    assert rejected_origin.status_code == 403
    assert rejected_origin.json()["detail"] == "Request origin is not allowed"

    listing = client.get("/users/me/saved-events", headers=cookie_headers(cookies))
    assert listing.status_code == 200
    assert listing.headers["cache-control"] == "no-store"
    assert listing.json() == {"data": [], "pagination": {"page": 1, "page_size": 20, "total": 0, "has_next": False}}


def test_save_persists_in_postgresql_and_repeat_save_is_idempotent(client, session_factory):
    cookies, user = register(client, "Save User", prefix="saved-persist")
    event_id = seed_event(session_factory, title="Persistent Event")

    created = client.post(
        f"/users/me/saved-events/{event_id}",
        headers=cookie_headers(cookies, csrf=True),
    )
    assert created.status_code == 201
    assert created.headers["cache-control"] == "no-store"
    body = created.json()
    assert body["event"]["id"] == str(event_id)
    assert body["event"]["status"] == "published"
    assert body["saved_status"] == "saved"
    assert set(body) == {"event", "saved_at", "saved_status"}
    assert "user_id" not in body and "scratchpad" not in body

    rows = read_saved_rows(session_factory, user["id"])
    assert len(rows) == 1
    assert rows[0].event_id == event_id
    assert rows[0].status == "saved"

    repeated = client.post(
        f"/users/me/saved-events/{event_id}",
        headers=cookie_headers(cookies, csrf=True),
    )
    assert repeated.status_code == 200
    assert repeated.json()["event"]["id"] == str(event_id)
    assert len(read_saved_rows(session_factory, user["id"])) == 1


def test_concurrent_save_requests_do_not_create_duplicate_rows(client, session_factory):
    cookies, user = register(client, "Concurrent User", prefix="saved-concurrent")
    event_id = seed_event(session_factory, title="Concurrent Event")
    headers = cookie_headers(cookies, csrf=True)

    async def send_concurrent():
        transport = httpx.ASGITransport(app=client.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as async_client:
            responses = await asyncio.gather(*[
                async_client.post(f"/users/me/saved-events/{event_id}", headers=headers)
                for _ in range(5)
            ])
            return [response.status_code for response in responses]

    statuses = asyncio.run(send_concurrent())
    assert all(code in {200, 201} for code in statuses)
    assert statuses.count(201) == 1
    assert statuses.count(200) == 4
    rows = read_saved_rows(session_factory, user["id"])
    assert len(rows) == 1


def test_list_paginates_filters_and_keeps_cancelled_completed_visible_without_drafts(client, session_factory):
    cookies, user = register(client, "List User", prefix="saved-list")
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    event_ids = []
    for index in range(5):
        event_id = seed_event(
            session_factory,
            title=f"Saved List Event {index}",
            category="Workshop" if index == 1 else "Hackathon",
            event_type="workshop" if index == 1 else "hackathon",
            city="Mumbai" if index == 1 else "Pune",
            difficulty="intermediate" if index == 1 else "beginner",
            start_date=date(2027, 2, 10) if index == 1 else date(2027, 1, 10 + index),
            end_date=date(2027, 2, 12) if index == 1 else date(2027, 1, 12 + index),
            description=f"Unique description {index}",
        )
        event_ids.append(event_id)
        response = client.post(
            f"/users/me/saved-events/{event_id}",
            headers=cookie_headers(cookies, csrf=True),
        )
        assert response.status_code == 201

    # Cancelled and completed bookmarks stay visible with their actual lifecycle status.
    set_event_status(session_factory, event_ids[3], "cancelled")
    set_event_status(session_factory, event_ids[4], "completed")
    # A legacy row that points to a draft must not expose draft data.
    draft_id = seed_event(session_factory, title="Hidden Saved Draft", status="draft")
    user_id = UUID(user["id"])

    async def add_legacy_draft_row():
        async with session_factory() as session:
            session.add(SavedEvent(
                id=uuid4(), user_id=user_id, event_id=draft_id, status="saved",
                created_at=base - timedelta(days=1), updated_at=base - timedelta(days=1),
            ))
            await session.commit()

    asyncio.run(add_legacy_draft_row())
    set_saved_timestamps(session_factory, [
        (user_id, event_ids[0], base + timedelta(minutes=1)),
        (user_id, event_ids[1], base + timedelta(minutes=2)),
        (user_id, event_ids[2], base + timedelta(minutes=3)),
        (user_id, event_ids[3], base + timedelta(minutes=4)),
        (user_id, event_ids[4], base + timedelta(minutes=5)),
    ])

    page_one = client.get(
        "/users/me/saved-events?page=1&page_size=2",
        headers=cookie_headers(cookies),
    )
    assert page_one.status_code == 200
    body_one = page_one.json()
    assert body_one["pagination"] == {"page": 1, "page_size": 2, "total": 5, "has_next": True}
    assert [item["event"]["id"] for item in body_one["data"]] == [str(event_ids[4]), str(event_ids[3])]
    assert [item["event"]["status"] for item in body_one["data"]] == ["completed", "cancelled"]
    assert "Hidden Saved Draft" not in [item["event"]["title"] for item in body_one["data"]]

    page_three = client.get("/users/me/saved-events?page=3&page_size=2", headers=cookie_headers(cookies))
    assert page_three.status_code == 200
    assert [item["event"]["id"] for item in page_three.json()["data"]] == [str(event_ids[0])]
    assert page_three.json()["pagination"]["has_next"] is False

    filtered = client.get(
        "/users/me/saved-events?search=List%20Event%201&category=Workshop&event_type=workshop"
        "&city=Mumbai&difficulty=intermediate&start_from=2027-02-01&start_to=2027-02-28",
        headers=cookie_headers(cookies),
    )
    assert filtered.status_code == 200
    assert filtered.json()["pagination"]["total"] == 1
    assert filtered.json()["data"][0]["event"]["id"] == str(event_ids[1])

    search_miss = client.get("/users/me/saved-events?search=no-such-event", headers=cookie_headers(cookies))
    assert search_miss.status_code == 200
    assert search_miss.json()["data"] == []
    assert search_miss.json()["pagination"]["total"] == 0

    for query in (
        "page=0",
        "page_size=101",
        "page=abc",
        "difficulty=expert",
        "start_from=2027-02-31",
        "start_from=2027-05-01&start_to=2027-01-01",
        "search=" + "x" * 201,
    ):
        assert client.get(f"/users/me/saved-events?{query}", headers=cookie_headers(cookies)).status_code == 422


def test_lifecycle_save_rejections_and_removal_after_draft(client, session_factory):
    cookies, user = register(client, "Lifecycle User", prefix="saved-life")
    draft_id = seed_event(session_factory, title="Draft", status="draft")
    cancelled_id = seed_event(session_factory, title="Cancelled", status="cancelled")
    completed_id = seed_event(session_factory, title="Completed", status="completed")
    missing_id = uuid4()
    headers = cookie_headers(cookies, csrf=True)

    assert client.post(f"/users/me/saved-events/{draft_id}", headers=headers).status_code == 404
    assert client.post(f"/users/me/saved-events/{missing_id}", headers=headers).status_code == 404
    assert client.post(f"/users/me/saved-events/{cancelled_id}", headers=headers).status_code == 409
    assert client.post(f"/users/me/saved-events/{completed_id}", headers=headers).status_code == 409
    assert client.post("/users/me/saved-events/not-a-uuid", headers=headers).status_code == 422
    assert read_saved_rows(session_factory, user["id"]) == []

    # Past event dates do not prevent saving and do not delete a bookmark automatically.
    expired_id = seed_event(
        session_factory, title="Past Published Event", start_date=date(2020, 1, 1), end_date=date(2020, 1, 2)
    )
    saved = client.post(f"/users/me/saved-events/{expired_id}", headers=headers)
    assert saved.status_code == 201
    listed = client.get("/users/me/saved-events", headers=cookie_headers(cookies))
    assert [item["event"]["id"] for item in listed.json()["data"]] == [str(expired_id)]
    assert listed.json()["data"][0]["event"]["status"] == "published"

    # After an event becomes a draft, it disappears from GET, but removal still works.
    set_event_status(session_factory, expired_id, "draft")
    hidden = client.get("/users/me/saved-events", headers=cookie_headers(cookies))
    assert hidden.status_code == 200
    assert hidden.json()["data"] == []
    removed = client.delete(f"/users/me/saved-events/{expired_id}", headers=cookie_headers(cookies, csrf=True))
    assert removed.status_code == 204
    assert removed.content == b""
    assert read_saved_rows(session_factory, user["id"]) == []


def test_user_ownership_isolation_and_repeated_removal(client, session_factory):
    cookies_a, user_a = register(client, "Owner A", prefix="saved-owner-a")
    cookies_b, user_b = register(client, "Owner B", prefix="saved-owner-b")
    event_id = seed_event(session_factory, title="Shared Public Event")

    saved_a = client.post(
        f"/users/me/saved-events/{event_id}",
        headers=cookie_headers(cookies_a, csrf=True),
        json={"user_id": user_b["id"]},
    )
    assert saved_a.status_code == 201
    rows_a = read_saved_rows(session_factory, user_a["id"])
    rows_b = read_saved_rows(session_factory, user_b["id"])
    assert len(rows_a) == 1 and rows_a[0].user_id == UUID(user_a["id"])
    assert rows_b == []

    list_b = client.get(
        f"/users/me/saved-events?user_id={user_a['id']}",
        headers=cookie_headers(cookies_b),
    )
    assert list_b.status_code == 200
    assert list_b.json()["data"] == []

    # User B can save the same public event independently, and cannot delete User A's row.
    saved_b = client.post(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies_b, csrf=True))
    assert saved_b.status_code == 201
    assert len(read_saved_rows(session_factory, user_a["id"])) == 1
    assert len(read_saved_rows(session_factory, user_b["id"])) == 1

    remove_b = client.delete(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies_b, csrf=True))
    assert remove_b.status_code == 204
    assert len(read_saved_rows(session_factory, user_a["id"])) == 1
    assert read_saved_rows(session_factory, user_b["id"]) == []

    # Repeated removal is safe and still does not touch User A.
    repeated_b = client.delete(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies_b, csrf=True))
    assert repeated_b.status_code == 204
    assert len(read_saved_rows(session_factory, user_a["id"])) == 1

    list_a = client.get(f"/users/me/saved-events?user_id={user_b['id']}", headers=cookie_headers(cookies_a))
    assert list_a.status_code == 200
    assert [item["event"]["id"] for item in list_a.json()["data"]] == [str(event_id)]

    remove_a = client.delete(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies_a, csrf=True))
    assert remove_a.status_code == 204
    assert read_saved_rows(session_factory) == []


def test_legacy_saved_event_records_remain_retrievable(client, session_factory):
    cookies, user = register(client, "Legacy User", prefix="saved-legacy")
    event_id = seed_event(session_factory, title="Legacy Saved Event")
    legacy_time = datetime(2025, 5, 1, 9, 30, tzinfo=timezone.utc)

    async def add_legacy_row():
        async with session_factory() as session:
            session.add(SavedEvent(
                id=uuid4(),
                user_id=UUID(user["id"]),
                event_id=event_id,
                status="interested",
                created_at=legacy_time,
                updated_at=legacy_time,
            ))
            await session.commit()

    asyncio.run(add_legacy_row())
    response = client.get("/users/me/saved-events", headers=cookie_headers(cookies))
    assert response.status_code == 200
    body = response.json()
    assert body["pagination"]["total"] == 1
    item = body["data"][0]
    assert item["event"]["id"] == str(event_id)
    assert item["event"]["title"] == "Legacy Saved Event"
    assert item["saved_status"] == "interested"
    assert item["saved_at"].startswith("2025-05-01T09:30:00")
    rows = read_saved_rows(session_factory, user["id"])
    assert len(rows) == 1 and rows[0].status == "interested"


def test_legacy_save_route_persists_through_shared_service(client, session_factory):
    cookies, user = register(client, "Legacy Route User", prefix="saved-legacy-route")
    event_id = seed_event(session_factory, title="Legacy Route Event")
    response = client.post(
        f"/events/{event_id}/save",
        headers=cookie_headers(cookies, csrf=True),
        json={"status": "saved"},
    )
    assert response.status_code == 200
    assert response.json()["event"]["id"] == str(event_id)
    rows = read_saved_rows(session_factory, user["id"])
    assert len(rows) == 1 and rows[0].event_id == event_id and rows[0].status == "saved"
    repeated = client.post(
        f"/events/{event_id}/save",
        headers=cookie_headers(cookies, csrf=True),
        json={"status": "saved"},
    )
    assert repeated.status_code == 200
    assert len(read_saved_rows(session_factory, user["id"])) == 1


def test_deactivated_account_cannot_read_or_change_saved_events(client, session_factory):
    cookies, user = register(client, "Deactivated Saved User", prefix="saved-deactivated")
    event_id = seed_event(session_factory, title="Deactivated Event")
    saved = client.post(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies, csrf=True))
    assert saved.status_code == 201

    async def deactivate():
        async with session_factory() as session:
            account = await session.get(User, UUID(user["id"]))
            account.is_active = False
            await session.commit()

    asyncio.run(deactivate())
    assert client.get("/users/me/saved-events", headers=cookie_headers(cookies)).status_code == 401
    assert client.post(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies, csrf=True)).status_code == 401
    assert client.delete(f"/users/me/saved-events/{event_id}", headers=cookie_headers(cookies, csrf=True)).status_code == 401
    assert len(read_saved_rows(session_factory, user["id"])) == 1


def test_database_transaction_failure_returns_safe_503_without_false_success(client, session_factory):
    cookies, user = register(client, "Failure User", prefix="saved-failure")
    event_id = seed_event(session_factory, title="Failure Event")

    async def install_trigger():
        async with session_factory() as session:
            await session.execute(text("""
                CREATE OR REPLACE FUNCTION hacktrack_fail_saved_insert() RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'forced saved-event failure';
                END;
                $$ LANGUAGE plpgsql;
            """))
            await session.execute(text("""
                CREATE TRIGGER hacktrack_fail_saved_insert_trigger
                BEFORE INSERT ON user_saved_events
                FOR EACH ROW EXECUTE FUNCTION hacktrack_fail_saved_insert();
            """))
            await session.commit()

    async def remove_trigger():
        async with session_factory() as session:
            await session.execute(text("DROP TRIGGER IF EXISTS hacktrack_fail_saved_insert_trigger ON user_saved_events"))
            await session.execute(text("DROP FUNCTION IF EXISTS hacktrack_fail_saved_insert()"))
            await session.commit()

    asyncio.run(install_trigger())
    try:
        response = client.post(
            f"/users/me/saved-events/{event_id}",
            headers=cookie_headers(cookies, csrf=True),
        )
        assert response.status_code == 503
        assert response.headers["retry-after"] == "5"
        assert response.json() == {"detail": "Saved events service temporarily unavailable"}
        assert "forced" not in response.text
        assert read_saved_rows(session_factory, user["id"]) == []
    finally:
        asyncio.run(remove_trigger())


def test_saved_event_model_reuses_existing_table_constraints():
    assert SavedEvent.__tablename__ == "user_saved_events"
    unique_columns = {
        tuple(column.name for column in constraint.columns)
        for constraint in SavedEvent.__table__.constraints
        if constraint.__class__.__name__ == "UniqueConstraint"
    }
    assert ("user_id", "event_id") in unique_columns
    foreign_keys = {fk.target_fullname for fk in SavedEvent.__table__.foreign_keys}
    assert foreign_keys == {"users.id", "events.id"}
