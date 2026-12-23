"""Event persistence and HTTP contract checks against disposable PostgreSQL."""

import asyncio
import os
from datetime import date, datetime, timezone
from urllib.parse import urlparse
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.config import settings
from app.database.base import Base
from app.dependencies import get_db
from app.main import create_app
from app.models.admin_audit import AdminAuditLog  # noqa: F401
from app.models.event import Event
from app.models.user import User  # noqa: F401


TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    parsed = urlparse(TEST_DATABASE_URL)
    if parsed.hostname != "127.0.0.1" or parsed.port != 55432 or parsed.path.lstrip("/") != "hacktrack_security_test":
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
    monkeypatch.setattr(settings, "DEBUG", True)
    monkeypatch.setattr(settings, "HOST", "127.0.0.1")
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", ["http://localhost:3000"])
    monkeypatch.setattr(settings, "AUTH_DEV_MEMORY_SINGLE_PROCESS", True)
    monkeypatch.setattr(settings, "AUTH_DEV_MEMORY_SINGLE_WORKER", True)
    app = create_app()

    async def test_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = test_get_db
    with TestClient(app) as test_client:
        yield test_client


def clear_events(session_factory):
    async def clear():
        async with session_factory() as session:
            await session.execute(delete(Event))
            await session.commit()
    asyncio.run(clear())


def seed_events(session_factory):
    definitions = [
        ("00000000-0000-0000-0000-000000000001", "Pune Python Hack", "Hackathon", "hackathon", "Pune", "beginner", date(2027, 1, 10), "published"),
        ("00000000-0000-0000-0000-000000000002", "Mumbai Rust Workshop", "Workshop", "workshop", "Mumbai", "intermediate", date(2027, 2, 10), "published"),
        ("00000000-0000-0000-0000-000000000003", "Secret Draft", "Hackathon", "hackathon", "Pune", "advanced", date(2027, 1, 10), "draft"),
        ("00000000-0000-0000-0000-000000000004", "Cancelled Pune Event", "Hackathon", "hackathon", "Pune", "beginner", date(2027, 1, 10), "cancelled"),
        ("00000000-0000-0000-0000-000000000005", "Completed Pune Event", "Hackathon", "hackathon", "Pune", "beginner", date(2027, 4, 10), "completed"),
    ]

    async def seed():
        async with session_factory() as session:
            session.add_all([
                Event(id=UUID(event_id), title=title, category=category, event_type=kind,
                      city=city, difficulty=difficulty, start_date=start, status=lifecycle,
                      legacy_status="legacy untouched", format="offline", timezone="Asia/Kolkata",
                      registration_deadline=datetime(2027, 1, 1, tzinfo=timezone.utc),
                      location="Venue string preserved", tags=[], required_skills=[])
                for event_id, title, category, kind, city, difficulty, start, lifecycle in definitions
            ])
            await session.commit()
    asyncio.run(seed())
    return [UUID(item[0]) for item in definitions]


def test_list_empty_database_and_invalid_queries(client, session_factory):
    clear_events(session_factory)
    response = client.get("/events")
    assert response.status_code == 200
    assert response.json() == {"data": [], "pagination": {"page": 1, "page_size": 20, "total": 0, "has_next": False}}
    assert client.get("/events?page=0").status_code == 422
    assert client.get("/events?sort_by=unknown").status_code == 422
    assert client.get("/events?start_from=2027-02-01&start_to=2027-01-01").status_code == 422


def test_list_filters_lifecycle_and_stable_pagination(client, session_factory):
    clear_events(session_factory)
    ids = seed_events(session_factory)
    all_events = client.get("/events?page_size=100")
    assert all_events.status_code == 200
    body = all_events.json()
    assert body["pagination"] == {"page": 1, "page_size": 100, "total": 4, "has_next": False}
    assert "Secret Draft" not in [event["title"] for event in body["data"]]
    assert {event["status"] for event in body["data"]} == {"published", "cancelled", "completed"}

    cases = [
        ("search=Pune%20Python", "Pune Python Hack"),
        ("category=Workshop", "Mumbai Rust Workshop"),
        ("event_type=workshop", "Mumbai Rust Workshop"),
        ("start_from=2027-02-01&start_to=2027-02-28", "Mumbai Rust Workshop"),
        ("city=mumbai", "Mumbai Rust Workshop"),
        ("difficulty=intermediate", "Mumbai Rust Workshop"),
    ]
    for query, expected in cases:
        result = client.get(f"/events?{query}")
        assert result.status_code == 200, query
        assert [item["title"] for item in result.json()["data"]] == [expected], query

    first = client.get("/events?page=1&page_size=1&sort_by=start_date&sort_order=asc").json()
    second = client.get("/events?page=2&page_size=1&sort_by=start_date&sort_order=asc").json()
    assert first["pagination"]["has_next"] is True
    assert [first["data"][0]["id"], second["data"][0]["id"]] == [str(ids[0]), str(ids[3])]
    title_desc = client.get("/events?page_size=100&sort_by=title&sort_order=desc").json()
    assert [item["title"] for item in title_desc["data"]] == sorted(
        [item["title"] for item in title_desc["data"]], reverse=True
    )


def test_detail_visibility_and_missing_invalid_ids(client, session_factory):
    clear_events(session_factory)
    ids = seed_events(session_factory)
    for event_id in (ids[0], ids[3], ids[4]):
        response = client.get(f"/events/{event_id}")
        assert response.status_code == 200
        payload = response.json()
        assert payload["id"] == str(event_id)
        assert isinstance(UUID(payload["id"]), UUID)
        serialized_deadline = datetime.fromisoformat(payload["registration_deadline"].replace("Z", "+00:00"))
        assert serialized_deadline.utcoffset() is not None
        assert payload["description"] is None
        assert "participants_count" not in payload and "embedding_id" not in payload
    assert client.get(f"/events/{ids[2]}").status_code == 404
    assert client.get(f"/events/{UUID(int=99)}").status_code == 404
    invalid = client.get("/events/not-a-uuid")
    assert invalid.status_code == 422
    assert invalid.json()["detail"] == "Invalid request data"
    assert invalid.json()["errors"][0]["field"] == "event_id"


def test_event_database_constraints_and_timezone_persistence(session_factory):
    clear_events(session_factory)

    async def checks():
        async with session_factory() as session:
            good = Event(title="Valid", category="Hackathon", legacy_status="open", status="published",
                         start_date=date(2027, 1, 1), end_date=date(2027, 1, 2),
                         registration_deadline=datetime(2026, 12, 31, tzinfo=timezone.utc),
                         tags=[], required_skills=[])
            session.add(good)
            await session.commit()
            await session.refresh(good)
            assert good.registration_deadline.utcoffset().total_seconds() == 0
            good_id = good.id

            invalid_rows = [
                Event(title="Bad lifecycle", category="Hackathon", legacy_status="x", status="invented"),
                Event(title="Bad dates", category="Hackathon", legacy_status="x", status="published",
                      start_date=date(2027, 2, 2), end_date=date(2027, 2, 1)),
                Event(title="Bad participants", category="Hackathon", legacy_status="x", status="published", participants_count=-1),
                Event(title="Bad format", category="Hackathon", legacy_status="x", status="published", format="space"),
                Event(title="Bad difficulty", category="Hackathon", legacy_status="x", status="published", difficulty="expert"),
                Event(title=None, category="Hackathon", legacy_status="x", status="draft"),
            ]
            for row in invalid_rows:
                session.add(row)
                with pytest.raises(IntegrityError):
                    await session.commit()
                await session.rollback()

            session.expunge(good)
            duplicate = Event(id=good_id, title="Duplicate id", category="Hackathon", legacy_status="x", status="draft")
            session.add(duplicate)
            with pytest.raises(IntegrityError):
                await session.commit()
            await session.rollback()

    asyncio.run(checks())


def test_expiration_is_derived_and_does_not_change_database_lifecycle(session_factory):
    clear_events(session_factory)
    ids = seed_events(session_factory)

    async def load():
        async with session_factory() as session:
            event = await session.get(Event, ids[0])
            event.end_date = date(2026, 1, 1)
            assert EventService.is_expired(event, today=date(2026, 12, 17))
            await session.refresh(event)
            assert event.status == "published"

    from app.services.events.event_service import EventService
    asyncio.run(load())
