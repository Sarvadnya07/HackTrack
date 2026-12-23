"""Recommendation HTTP, persistence, isolation and concurrency checks against disposable PostgreSQL."""

import asyncio
from datetime import date, datetime, timedelta, timezone
import math
import os
from urllib.parse import urlparse
from uuid import UUID, uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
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
from app.repositories.recommendation_repository import RecommendationRepository

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    parsed = urlparse(TEST_DATABASE_URL)
    if (
        parsed.hostname not in {"127.0.0.1", "localhost"}
        or parsed.port != 55432
        or parsed.path.lstrip("/") != "hacktrack_security_test"
    ):
        raise RuntimeError("Refusing a non-isolated PostgreSQL test URL")

pytestmark = pytest.mark.skipif(
    not TEST_DATABASE_URL,
    reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured",
)

TODAY = datetime.now(timezone.utc).date()
FUTURE_START = TODAY + timedelta(days=30)
FUTURE_END = TODAY + timedelta(days=32)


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
def clear_recommendation_data(session_factory):
    async def clear():
        async with session_factory() as session:
            await session.execute(delete(SavedEvent))
            await session.execute(delete(Event))
            await session.execute(delete(User))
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


def register(client: TestClient, name: str, prefix: str = "rec") -> tuple[dict[str, str], dict]:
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


def patch_profile(client: TestClient, cookies: dict[str, str], **payload) -> dict:
    response = client.patch(
        "/users/me",
        headers=cookie_headers(cookies, csrf=True),
        json=payload,
    )
    assert response.status_code == 200, response.text
    return response.json()


def seed_event(
    session_factory,
    *,
    title: str,
    status: str = "published",
    category: str = "Hackathon",
    event_type: str | None = "hackathon",
    city: str | None = "Pune",
    difficulty: str | None = "beginner",
    tags: list[str] | None = None,
    required_skills: list[str] | None = None,
    format: str = "offline",
    start_date: date | None = FUTURE_START,
    end_date: date | None = FUTURE_END,
    registration_deadline: datetime | None = None,
    description: str | None = "Recommendation test event.",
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
                tags=tags or [],
                required_skills=required_skills or [],
                format=format,
                start_date=start_date,
                end_date=end_date,
                registration_deadline=registration_deadline,
                timezone="UTC",
                legacy_status="upcoming",
                status=status,
            ))
            await session.commit()

    asyncio.run(seed())
    return event_id


def save_event(client: TestClient, cookies: dict[str, str], event_id: UUID) -> None:
    response = client.post(
        f"/users/me/saved-events/{event_id}",
        headers=cookie_headers(cookies, csrf=True),
    )
    assert response.status_code == 201, response.text


def get_recommendations(client: TestClient, cookies: dict[str, str], query: str = ""):
    suffix = f"?{query}" if query else ""
    return client.get(f"/recommendations{suffix}", headers=cookie_headers(cookies))


def test_recommendations_require_auth_validate_query_and_never_leak_private_fields(client):
    assert client.get("/recommendations").status_code == 401
    cookies, _ = register(client, "Auth User", prefix="rec-auth")
    response = get_recommendations(client, cookies)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "data": [],
        "pagination": {"page": 1, "page_size": 10, "total": 0, "has_next": False},
        "recommendation_mode": "fallback",
    }

    for query in (
        "page=0",
        "page=abc",
        "page_size=0",
        "page_size=101",
        "difficulty=expert",
        "category=" + "x" * 101,
        "event_type=" + "x" * 101,
        "city=" + "x" * 121,
    ):
        invalid = get_recommendations(client, cookies, query)
        assert invalid.status_code == 422, query
        assert invalid.json()["detail"] == "Invalid request data"


def test_personalized_results_use_real_skills_city_filters_and_pagination(client, session_factory):
    cookies, user = register(client, "Personal User", prefix="rec-personal")
    patch_profile(client, cookies, skills=["Python", "AI"], city="Pune")

    match_id = seed_event(
        session_factory, title="Skill City Match", category="Hackathon", event_type="hackathon",
        required_skills=["Python"], tags=["AI"], city="Pune", format="offline",
        start_date=FUTURE_START + timedelta(days=1), end_date=FUTURE_END + timedelta(days=1),
    )
    skill_only_id = seed_event(
        session_factory, title="Skill Only Match", category="Workshop", event_type="workshop",
        required_skills=["Python"], tags=[], city="Mumbai", format="offline",
        start_date=FUTURE_START + timedelta(days=2), end_date=FUTURE_END + timedelta(days=2),
    )
    city_only_id = seed_event(
        session_factory, title="City Only Match", category="Workshop", event_type="workshop",
        required_skills=["Rust"], tags=[], city="Pune", format="offline", difficulty="advanced",
        start_date=FUTURE_START + timedelta(days=3), end_date=FUTURE_END + timedelta(days=3),
    )
    seed_event(
        session_factory, title="No Match", category="Workshop", event_type="workshop",
        required_skills=["Rust"], tags=[], city="Mumbai", format="online",
    )

    response = get_recommendations(client, cookies, "page=1&page_size=10")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"data", "pagination", "recommendation_mode"}
    assert body["recommendation_mode"] == "personalized"
    assert body["pagination"] == {"page": 1, "page_size": 10, "total": 3, "has_next": False}
    assert [item["event"]["id"] for item in body["data"]] == [
        str(match_id), str(skill_only_id), str(city_only_id)
    ]
    assert [item["relevance_score"] for item in body["data"]] == [0.6, 0.45, 0.15]

    top = body["data"][0]
    assert set(top) == {"event", "relevance_score", "reasons"}
    assert set(top["event"]) == {
        "id", "title", "description", "category", "event_type", "tags", "required_skills",
        "difficulty", "start_date", "end_date", "registration_deadline", "timezone", "location",
        "format", "venue", "address", "city", "state", "country", "pincode", "prize_pool",
        "organizer", "organizer_url", "registration_url", "source_url", "cover_image_url",
        "latitude", "longitude", "location_precision", "location_source", "location_geocoded_at",
        "status", "published_at", "first_seen_at", "last_verified_at", "created_at", "updated_at",
    }
    assert [reason["code"] for reason in top["reasons"]] == ["skill_match", "city_match"]
    assert top["reasons"][0]["matched_values"] == ["AI", "Python"]
    assert top["reasons"][0]["label"] == "Matches your profile skills"
    assert top["reasons"][1]["matched_values"] == ["Pune"]
    for forbidden in ("email", "hashed_password", "user_id", "saved_events", "saved_at", "embedding_id", "participants_count"):
        assert forbidden not in response.text

    filtered_city = get_recommendations(client, cookies, "city=Mumbai").json()
    assert [item["event"]["id"] for item in filtered_city["data"]] == [str(skill_only_id)]
    filtered_category = get_recommendations(client, cookies, "category=Workshop").json()
    assert [item["event"]["id"] for item in filtered_category["data"]] == [str(skill_only_id), str(city_only_id)]
    filtered_type = get_recommendations(client, cookies, "event_type=hackathon").json()
    assert [item["event"]["id"] for item in filtered_type["data"]] == [str(match_id)]
    filtered_difficulty = get_recommendations(client, cookies, "difficulty=advanced").json()
    assert [item["event"]["id"] for item in filtered_difficulty["data"]] == [str(city_only_id)]
    filtered_empty = get_recommendations(client, cookies, "category=Conference").json()
    assert filtered_empty["data"] == []
    assert filtered_empty["pagination"]["total"] == 0
    assert filtered_empty["recommendation_mode"] == "personalized"

    page_one = get_recommendations(client, cookies, "page=1&page_size=2").json()
    page_two = get_recommendations(client, cookies, "page=2&page_size=2").json()
    assert page_one["pagination"] == {"page": 1, "page_size": 2, "total": 3, "has_next": True}
    assert [item["event"]["id"] for item in page_one["data"]] == [str(match_id), str(skill_only_id)]
    assert page_two["pagination"] == {"page": 2, "page_size": 2, "total": 3, "has_next": False}
    assert [item["event"]["id"] for item in page_two["data"]] == [str(city_only_id)]


def test_users_are_isolated_and_saved_history_drives_category_and_type_preferences(client, session_factory):
    cookies_a, user_a = register(client, "User A", prefix="rec-user-a")
    cookies_b, user_b = register(client, "User B", prefix="rec-user-b")
    patch_profile(client, cookies_a, skills=["Python"], city="Pune")
    patch_profile(client, cookies_b, skills=["Rust"], city="Mumbai")

    saved_conf_1 = seed_event(
        session_factory, title="A Saved Conference One", category="Conference", event_type="conference",
        required_skills=["Go"], city="Pune", format="offline",
    )
    saved_conf_2 = seed_event(
        session_factory, title="A Saved Conference Two", category="Conference", event_type="conference",
        required_skills=["Go"], city="Pune", format="offline",
    )
    save_event(client, cookies_a, saved_conf_1)
    save_event(client, cookies_a, saved_conf_2)

    python_target = seed_event(
        session_factory, title="Python Pune Target", category="Hackathon", event_type="hackathon",
        required_skills=["Python"], tags=[], city="Pune", format="offline",
        start_date=FUTURE_START, end_date=FUTURE_END,
    )
    conference_target = seed_event(
        session_factory, title="Conference Rust Target", category="Conference", event_type="conference",
        required_skills=["Rust"], tags=[], city="Mumbai", format="offline",
        start_date=FUTURE_START + timedelta(days=1), end_date=FUTURE_END + timedelta(days=1),
    )

    a_body = get_recommendations(client, cookies_a, "page_size=50").json()
    a_ids = [item["event"]["id"] for item in a_body["data"]]
    assert str(saved_conf_1) not in a_ids and str(saved_conf_2) not in a_ids
    assert a_ids[0] == str(python_target)
    assert a_ids[1] == str(conference_target)
    conference_item_a = a_body["data"][1]
    assert [reason["code"] for reason in conference_item_a["reasons"]] == [
        "saved_category_match", "saved_type_match"
    ]
    assert conference_item_a["reasons"][0]["matched_values"] == ["Conference"]
    assert conference_item_a["reasons"][1]["matched_values"] == ["conference"]
    assert conference_item_a["relevance_score"] == round(0.25 * 0.5 + 0.15 * 0.5, 6)

    b_body = get_recommendations(client, cookies_b, "page_size=50").json()
    b_ids = [item["event"]["id"] for item in b_body["data"]]
    assert b_ids[0] == str(conference_target)
    conference_item_b = b_body["data"][0]
    assert [reason["code"] for reason in conference_item_b["reasons"]] == ["skill_match", "city_match"]
    assert all(reason["code"].startswith("saved_") is False for item in b_body["data"] for reason in item["reasons"])
    assert str(python_target) not in b_ids
    assert a_ids != b_ids

    # Ownership is derived from the session, not from a client-supplied query value.
    b_saved = client.get(
        f"/users/me/saved-events?user_id={user_a['id']}",
        headers=cookie_headers(cookies_b),
    )
    assert b_saved.status_code == 200
    assert b_saved.json()["data"] == []
    b_attempt = get_recommendations(client, cookies_b, f"user_id={user_a['id']}").json()
    assert all(reason["code"].startswith("saved_") is False for item in b_attempt["data"] for reason in item["reasons"])

    # Profile changes update the signal set immediately on the next API read.
    patch_profile(client, cookies_a, skills=[], city=None)
    client.delete(
        f"/users/me/saved-events/{saved_conf_1}", headers=cookie_headers(cookies_a, csrf=True)
    )
    client.delete(
        f"/users/me/saved-events/{saved_conf_2}", headers=cookie_headers(cookies_a, csrf=True)
    )
    fallback_a = get_recommendations(client, cookies_a, "page_size=50").json()
    assert fallback_a["recommendation_mode"] == "fallback"
    assert all(item["reasons"] == [] and item["relevance_score"] == 0.0 for item in fallback_a["data"])
    assert str(saved_conf_1) in [item["event"]["id"] for item in fallback_a["data"]]


def test_lifecycle_expiry_and_already_saved_events_are_excluded(client, session_factory):
    cookies, _ = register(client, "Lifecycle User", prefix="rec-life")
    patch_profile(client, cookies, skills=["Python"], city="Pune")

    eligible_id = seed_event(
        session_factory, title="Eligible Published", required_skills=["Python"], start_date=FUTURE_START,
        end_date=FUTURE_END,
    )
    ongoing_id = seed_event(
        session_factory, title="Ongoing Published", required_skills=["Python"],
        start_date=TODAY - timedelta(days=1), end_date=TODAY + timedelta(days=1),
    )
    saved_id = seed_event(
        session_factory, title="Already Saved Published", required_skills=["Python"], start_date=FUTURE_START,
        end_date=FUTURE_END,
    )
    save_event(client, cookies, saved_id)

    seed_event(
        session_factory, title="Expired End", required_skills=["Python"],
        start_date=TODAY - timedelta(days=5), end_date=TODAY - timedelta(days=1),
    )
    seed_event(
        session_factory, title="Expired Deadline", required_skills=["Python"],
        registration_deadline=datetime.now(timezone.utc) - timedelta(minutes=1),
    )
    seed_event(session_factory, title="Never Show Draft", status="draft", required_skills=["Python"])
    seed_event(session_factory, title="Never Show Cancelled", status="cancelled", required_skills=["Python"])
    seed_event(session_factory, title="Never Show Completed", status="completed", required_skills=["Python"])

    body = get_recommendations(client, cookies, "page_size=100").json()
    assert body["recommendation_mode"] == "personalized"
    titles = [item["event"]["title"] for item in body["data"]]
    ids = [item["event"]["id"] for item in body["data"]]
    assert set(ids) == {str(eligible_id), str(ongoing_id)}
    assert str(saved_id) not in ids
    for forbidden in ("Already Saved Published", "Expired End", "Expired Deadline", "Never Show Draft",
                      "Never Show Cancelled", "Never Show Completed"):
        assert forbidden not in titles
    assert all(item["event"]["status"] == "published" for item in body["data"])


def test_cold_start_fallback_empty_database_and_personalized_no_matches(client, session_factory):
    cookies, _ = register(client, "Cold Start User", prefix="rec-cold")
    empty = get_recommendations(client, cookies).json()
    assert empty == {
        "data": [],
        "pagination": {"page": 1, "page_size": 10, "total": 0, "has_next": False},
        "recommendation_mode": "fallback",
    }

    later_id = seed_event(
        session_factory, title="Fallback Later", start_date=FUTURE_START + timedelta(days=5),
        end_date=FUTURE_END + timedelta(days=5),
    )
    earlier_id = seed_event(
        session_factory, title="Fallback Earlier", start_date=FUTURE_START,
        end_date=FUTURE_END,
    )
    undated_id = seed_event(
        session_factory, title="Fallback Undated", start_date=None, end_date=None, format="online",
        category="Meetup", event_type=None, city=None, difficulty=None, tags=[], required_skills=[],
    )
    seed_event(session_factory, title="Fallback Draft", status="draft")
    seed_event(session_factory, title="Fallback Cancelled", status="cancelled")
    seed_event(session_factory, title="Fallback Completed", status="completed")

    fallback = get_recommendations(client, cookies, "page_size=100").json()
    assert fallback["recommendation_mode"] == "fallback"
    assert fallback["pagination"]["total"] == 3
    assert [item["event"]["id"] for item in fallback["data"]] == [
        str(earlier_id), str(later_id), str(undated_id)
    ]
    assert all(item["relevance_score"] == 0.0 and item["reasons"] == [] for item in fallback["data"])
    assert all(item["event"]["status"] == "published" for item in fallback["data"])

    filtered = get_recommendations(client, cookies, "category=Meetup").json()
    assert [item["event"]["id"] for item in filtered["data"]] == [str(undated_id)]

    # A user with real signals gets an honest personalized mode and no fabricated matches.
    patch_profile(client, cookies, skills=["Rust"], city="Delhi")
    no_match = get_recommendations(client, cookies, "page_size=100").json()
    assert no_match["data"] == []
    assert no_match["pagination"]["total"] == 0
    assert no_match["recommendation_mode"] == "personalized"


def test_concurrent_requests_and_database_changes_do_not_corrupt_recommendations(client, session_factory):
    cookies, _ = register(client, "Concurrent User", prefix="rec-concurrent")
    patch_profile(client, cookies, skills=["Python"], city="Pune")

    stable_id = seed_event(session_factory, title="Stable Match", required_skills=["Python"])
    toggled_id = seed_event(session_factory, title="Toggled Match", required_skills=["Python"], status="cancelled")
    draft_id = seed_event(session_factory, title="Draft Match", required_skills=["Python"], status="draft")
    completed_id = seed_event(session_factory, title="Completed Match", required_skills=["Python"], status="completed")
    headers = cookie_headers(cookies)

    async def scenario():
        transport = httpx.ASGITransport(app=client.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as async_client:
            async def read_many():
                return await asyncio.gather(*[
                    async_client.get("/recommendations?page_size=100", headers=headers)
                    for _ in range(8)
                ])

            async def toggle_event():
                async with session_factory() as session:
                    event = await session.get(Event, toggled_id)
                    event.status = "published"
                    await session.commit()
                await asyncio.sleep(0.01)
                async with session_factory() as session:
                    event = await session.get(Event, toggled_id)
                    event.status = "cancelled"
                    await session.commit()

            return await asyncio.gather(read_many(), toggle_event())

    responses, _ = asyncio.run(scenario())
    allowed_ids = {str(stable_id), str(toggled_id)}
    forbidden_ids = {str(draft_id), str(completed_id)}
    for response in responses:
        assert response.status_code == 200
        body = response.json()
        assert body["recommendation_mode"] == "personalized"
        ids = [item["event"]["id"] for item in body["data"]]
        assert len(ids) == len(set(ids))
        assert set(ids) <= allowed_ids
        assert not (set(ids) & forbidden_ids)
        assert str(draft_id) not in response.text and str(completed_id) not in response.text
        assert body["pagination"]["total"] == len(ids)
        for item in body["data"]:
            assert item["event"]["status"] == "published"
            assert math.isfinite(item["relevance_score"])
            assert 0.0 <= item["relevance_score"] <= 1.0
            assert item["reasons"]

    first = get_recommendations(client, cookies, "page_size=100").json()
    second = get_recommendations(client, cookies, "page_size=100").json()
    assert first == second
    assert [item["event"]["id"] for item in first["data"]] == [str(stable_id)]


def test_database_failure_returns_safe_503_without_partial_results(client, monkeypatch):
    cookies, _ = register(client, "Failure User", prefix="rec-failure")

    async def fail(self, user_id):
        raise RuntimeError("forced private database detail")

    monkeypatch.setattr(RecommendationRepository, "list_saved_published_events", fail)
    response = get_recommendations(client, cookies)
    assert response.status_code == 503
    assert response.headers["retry-after"] == "5"
    assert response.json() == {"detail": "Recommendations service temporarily unavailable"}
    assert "forced" not in response.text


def test_deactivated_account_cannot_read_recommendations(client, session_factory):
    cookies, user = register(client, "Deactivated User", prefix="rec-deactivated")
    patch_profile(client, cookies, skills=["Python"])

    async def deactivate():
        async with session_factory() as session:
            account = await session.get(User, UUID(user["id"]))
            account.is_active = False
            await session.commit()

    asyncio.run(deactivate())
    assert get_recommendations(client, cookies).status_code == 401
