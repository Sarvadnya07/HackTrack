"""Tests for event submissions/moderation, SSRF IPv6/redirect guards, and Kaggle/registry metadata."""

import asyncio
import os
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlparse
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from app.api.routes import submissions as submissions_route  # noqa: E402
from app.core.permissions import get_current_active_user, require_admin  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.dependencies import get_db  # noqa: E402
from app.models.admin_audit import AdminAuditLog  # noqa: E402
from app.models.event import Event  # noqa: E402
from app.models.user import User  # noqa: E402
from scrapers.common.base_scraper import validate_public_http_url  # noqa: E402
from scrapers.registry import get_source_metadata, list_source_catalog  # noqa: E402
from scrapers.sources.kaggle_scraper import parse_kaggle_payload  # noqa: E402

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")


def test_source_registry_authorization_metadata():
    catalog = {m.name: m for m in list_source_catalog()}
    assert catalog["kaggle"].policy_status == "approved"
    assert catalog["kaggle"].enabled_by_default is True
    assert catalog["devpost"].policy_status == "blocked"
    assert catalog["devpost"].enabled_by_default is False
    assert catalog["townscript"].policy_status == "requires_permission"
    assert catalog["townscript"].enabled_by_default is False
    assert get_source_metadata("unstop").policy_status == "requires_permission"
    assert "ics_feed" in catalog


def test_kaggle_parser():
    events = parse_kaggle_payload([
        {
            "ref": "pune-ml-challenge",
            "title": "Pune ML Challenge",
            "description": "Predict transit demand.",
            "organizationName": "Kaggle",
            "reward": "$10,000",
            "enabledDate": "2027-01-01T00:00:00Z",
            "deadline": "2027-02-01T23:59:00Z",
            "tags": [{"name": "machine-learning"}],
        },
        {"title": ""},
    ])
    assert len(events) == 1
    assert events[0].source_platform == "kaggle"
    assert events[0].source_url == "https://www.kaggle.com/competitions/pune-ml-challenge"
    assert events[0].prize_pool == "$10,000"


def test_ssrf_blocks_ipv4_mapped_ipv6_and_internal_hosts():
    for bad in (
        "http://[::ffff:127.0.0.1]/admin",
        "http://[::ffff:169.254.169.254]/latest/meta-data/",
        "http://[::ffff:10.0.0.1]/internal",
        "http://metadata.google.internal/computeMetadata/v1/",
        "http://0.0.0.0/",
        "javascript:alert(1)",
    ):
        with pytest.raises(ValueError):
            validate_public_http_url(bad)


@pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")
def test_submissions_moderation_end_to_end():
    parsed = urlparse(TEST_DATABASE_URL)
    if parsed.hostname not in {"127.0.0.1", "localhost"} or parsed.port != 55432:
        raise RuntimeError("Refusing non-isolated DB URL")

    async def run():
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        maker = async_sessionmaker(engine, expire_on_commit=False)

        async with maker() as db:
            u1 = User(name="Sub User 1", email=f"sub1-{uuid4().hex[:8]}@hacktrack-qa.com", hashed_password="x", role="user")
            u2 = User(name="Sub User 2", email=f"sub2-{uuid4().hex[:8]}@hacktrack-qa.com", hashed_password="x", role="user")
            admin = User(name="Sub Admin", email=f"suba-{uuid4().hex[:8]}@hacktrack-qa.com", hashed_password="x", role="admin")
            db.add_all([u1, u2, admin])
            await db.commit()
            u1_id, u2_id, admin_id = u1.id, u2.id, admin.id

            current_user = u1
            app = FastAPI()
            app.include_router(submissions_route.router)

            async def override_db():
                async with maker() as session:
                    yield session

            async def override_user():
                return current_user

            async def override_admin():
                return admin

            app.dependency_overrides[get_db] = override_db
            app.dependency_overrides[get_current_active_user] = override_user
            app.dependency_overrides[require_admin] = override_admin

            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                # Reject unsafe URL scheme
                bad_url = await client.post("/submissions", json={
                    "title": "Bad URL Hack",
                    "category": "Hackathon",
                    "registration_url": "javascript:alert(1)",
                })
                assert bad_url.status_code == 422

                # User 1 submits valid event (stays pending, never auto-published)
                sub_title = f"Community Pune Hack {uuid4().hex[:6]}"
                created = await client.post("/submissions", json={
                    "title": sub_title,
                    "organizer": "Community Devs",
                    "category": "Hackathon",
                    "format": "offline",
                    "city": "Pune",
                    "start_date": "2027-07-01",
                    "end_date": "2027-07-02",
                    "registration_url": "https://example.org/register",
                })
                assert created.status_code == 201
                sub_data = created.json()
                assert sub_data["status"] == "pending"
                assert sub_data["published_event_id"] is None
                sub_id = sub_data["id"]

                # User 2 cannot see User 1's submission in /mine
                current_user = u2
                mine2 = await client.get("/submissions/mine")
                assert mine2.status_code == 200
                assert not any(r["id"] == sub_id for r in mine2.json()["data"])

                # Admin approves -> publishes Event + writes AdminAuditLog
                rev = await client.post(f"/submissions/{sub_id}/review", json={"action": "approve"})
                assert rev.status_code == 200
                rev_data = rev.json()
                assert rev_data["status"] == "approved"
                pub_id = rev_data["published_event_id"]
                assert pub_id is not None

                # Re-approving returns 409 Conflict
                assert (await client.post(f"/submissions/{sub_id}/review", json={"action": "approve"})).status_code == 409

                ev = await db.get(Event, pub_id)
                assert ev is not None and ev.status == "published" and ev.title == sub_title

                audits = (
                    await db.execute(select(AdminAuditLog).where(AdminAuditLog.action == "submission:approve"))
                ).scalars().all()
                assert len(audits) >= 1

                # Cleanup
                await db.delete(ev)
                for oid in (u1_id, u2_id, admin_id):
                    obj = await db.get(User, oid)
                    if obj is not None:
                        await db.delete(obj)
                await db.commit()
        await engine.dispose()

    asyncio.run(run())
