"""Operationalization Sprint tests: multi-source scrapers, workers, triggers, analytics, RAG."""

import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from app.api.routes import analytics as analytics_route  # noqa: E402
from app.api.routes import chat as chat_route  # noqa: E402
from app.core.permissions import require_admin  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.dependencies import get_current_user_id_optional, get_db  # noqa: E402
from app.models.event import Event  # noqa: E402
from app.models.notification import Notification, NotificationPreference  # noqa: E402
from app.models.saved_event import SavedEvent  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.notifications.trigger_service import (  # noqa: E402
    EmailDeliveryChannel,
    generate_deadline_reminders,
    generate_saved_event_status_alerts,
)
from app.workers.job_runner import run_job  # noqa: E402
from scrapers.registry import get_scraper, list_sources  # noqa: E402
from scrapers.sources.pune_college_scraper import parse_json_ld_events  # noqa: E402
from scrapers.sources.townscript_scraper import parse_townscript_payload  # noqa: E402

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")


def test_scraper_registry_and_multi_source_parsers():
    sources = list_sources()
    assert {"devpost", "townscript", "pune_college"}.issubset(sources)
    assert get_scraper("townscript").source_name == "townscript"
    with pytest.raises(ValueError):
        get_scraper("nonexistent")

    ts_events = parse_townscript_payload({
        "data": [
            {
                "eventName": "Pune AI Workshop",
                "city": "Pune",
                "venue": "Baner Tech Hub",
                "shortname": "pune-ai-workshop",
                "category": "Workshop",
                "tags": ["AI", "LLM"],
            },
            {"eventName": ""},
        ]
    })
    assert len(ts_events) == 1
    assert ts_events[0].source_platform == "townscript"
    assert ts_events[0].source_url == "https://www.townscript.com/e/pune-ai-workshop"

    html = (
        '<script type="application/ld+json">'
        '{"@type":"Event","name":"COEP MindSpark Hackathon","startDate":"2027-09-10",'
        '"location":{"name":"COEP Auditorium","address":{"addressLocality":"Pune","postalCode":"411005"}},'
        '"organizer":{"name":"COEP Tech"}}'
        "</script>"
    )
    college_events = parse_json_ld_events(html)
    assert len(college_events) == 1
    assert college_events[0].title == "COEP MindSpark Hackathon"
    assert college_events[0].pincode == "411005"


def test_delivery_channel_honestly_reports_not_configured():
    async def run():
        user = User(name="Test", email="t@hacktrack-qa.com", hashed_password="x", role="user")
        res = await EmailDeliveryChannel().send(user, "Hi", "Body")
        assert res.delivered is False
        assert res.reason == "not_configured"

    asyncio.run(run())


def test_scraper_ssrf_guard():
    from scrapers.common.base_scraper import validate_public_http_url

    validate_public_http_url("https://devpost.com/api/hackathons")
    for bad in (
        "file:///etc/passwd",
        "http://127.0.0.1:8000/health",
        "http://localhost/admin",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
        "http://192.168.1.1/",
    ):
        with pytest.raises(ValueError):
            validate_public_http_url(bad)


def test_notification_preference_opt_out_respected():
    if not TEST_DATABASE_URL:
        pytest.skip("isolated HACKTRACK_TEST_DATABASE_URL is not configured")

    async def run():
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        maker = async_sessionmaker(engine, expire_on_commit=False)
        async with maker() as db:
            now = datetime.now(timezone.utc)
            u = User(name="OptOut User", email=f"optout-{uuid4().hex[:8]}@hacktrack-qa.com", hashed_password="x", role="user")
            ev = Event(
                title=f"OptOut Hack {uuid4().hex[:6]}",
                category="Hackathon",
                city="Pune",
                format="offline",
                status="published",
                registration_deadline=now + timedelta(hours=10),
            )
            db.add_all([u, ev])
            await db.commit()
            u_id, ev_id = u.id, ev.id
            db.add_all([
                SavedEvent(user_id=u_id, event_id=ev_id),
                NotificationPreference(user_id=u_id, deadline_reminders=False),
            ])
            await db.commit()
            created = await generate_deadline_reminders(db, days_ahead=3, now=now)
            # Cleanup
            for model, oid in ((Event, ev_id), (User, u_id)):
                obj = await db.get(model, oid)
                if obj is not None:
                    await db.delete(obj)
            await db.commit()
            assert created == 0
        await engine.dispose()

    asyncio.run(run())


@pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")
def test_workers_triggers_analytics_and_rag_postgres():
    parsed = urlparse(TEST_DATABASE_URL)
    if parsed.hostname not in {"127.0.0.1", "localhost"} or parsed.port != 55432:
        raise RuntimeError("Refusing non-isolated DB URL")

    async def run():
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        maker = async_sessionmaker(engine, expire_on_commit=False)

        async with maker() as db:
            # 1. Background job runner: retries, idempotency, persistence
            key = f"ops-test-{uuid4().hex[:8]}"
            calls = {"count": 0}

            async def flaky_job(_session):
                calls["count"] += 1
                if calls["count"] == 1:
                    raise RuntimeError("transient")
                return {"ok": True}

            job1 = await run_job(db, "test_flaky", flaky_job, max_retries=2, backoff_base_seconds=0.01, idempotency_key=key)
            assert job1.status == "succeeded" and job1.attempts == 2
            job2 = await run_job(db, "test_flaky", flaky_job, idempotency_key=key)
            assert job2.id == job1.id and calls["count"] == 2

            # Timeout test
            async def slow_job(_session):
                await asyncio.sleep(1.0)
                return {}

            t_job = await run_job(db, "test_timeout", slow_job, max_retries=0, timeout_seconds=0.05)
            assert t_job.status == "timed_out"

            # 2. Notification triggers + dedupe + preferences
            now = datetime.now(timezone.utc)
            u = User(name="Trigger User", email=f"trig-{uuid4().hex[:8]}@hacktrack-qa.com", hashed_password="x", role="user")
            admin_u = User(name="Admin User", email=f"adm-{uuid4().hex[:8]}@hacktrack-qa.com", hashed_password="x", role="admin")
            ev_soon = Event(
                title=f"RAGVerified Quantum Hackathon {uuid4().hex[:6]}",
                description="Pune AI hackathon",
                category="Hackathon",
                city="Pune",
                format="offline",
                status="published",
                registration_deadline=now + timedelta(hours=12),
            )
            ev_cancel = Event(
                title=f"Cancelled Summit {uuid4().hex[:6]}",
                category="Conference",
                city="Pune",
                format="offline",
                status="cancelled",
            )
            db.add_all([u, admin_u, ev_soon, ev_cancel])
            await db.commit()
            u_id, admin_id, soon_id, cancel_id = u.id, admin_u.id, ev_soon.id, ev_cancel.id
            soon_title = ev_soon.title

            db.add_all([
                SavedEvent(user_id=u_id, event_id=soon_id),
                SavedEvent(user_id=u_id, event_id=cancel_id),
                NotificationPreference(user_id=u_id, deadline_reminders=True, saved_event_updates=True),
            ])
            await db.commit()

            created_dl = await generate_deadline_reminders(db, days_ahead=3, now=now)
            assert created_dl >= 1
            created_dl_again = await generate_deadline_reminders(db, days_ahead=3, now=now)
            assert created_dl_again == 0

            created_cancel = await generate_saved_event_status_alerts(db)
            assert created_cancel >= 1

            # 3. Analytics & Grounded RAG endpoints
            app = FastAPI()
            app.include_router(analytics_route.router)
            app.include_router(chat_route.router)

            async def override_db():
                async with maker() as session:
                    yield session

            async def override_opt_uid():
                return str(u_id)

            async def override_admin():
                return await db.get(User, admin_id)

            app.dependency_overrides[get_db] = override_db
            app.dependency_overrides[get_current_user_id_optional] = override_opt_uid
            app.dependency_overrides[require_admin] = override_admin

            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                ov = await client.get("/analytics/overview")
                assert ov.status_code == 200
                assert ov.json()["total_events"] >= 2

                track = await client.post("/analytics/events", json={
                    "event_type": "search",
                    "meta": {"city": "Pune", "pii_email": "must-not-be-stored"},
                })
                assert track.status_code == 202

                ops = await client.get("/analytics/ops")
                assert ops.status_code == 200
                assert any(r["job_name"] == "test_flaky" for r in ops.json()["recent_job_runs"])

                rag = await client.post("/api/chat", json={"message": "Tell me about RAGVerified Quantum Hackathon", "history": []})
                assert rag.status_code == 200
                rag_body = rag.json()
                assert any(s["title"] == soon_title for s in rag_body["sources"])

            # Cleanup
            for model, oid in ((Event, soon_id), (Event, cancel_id), (User, u_id), (User, admin_id)):
                obj = await db.get(model, oid)
                if obj is not None:
                    await db.delete(obj)
            await db.commit()
        await engine.dispose()

    asyncio.run(run())
