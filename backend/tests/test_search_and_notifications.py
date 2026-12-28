"""Tests for Workstream B: PostgreSQL Search API and Persistent Notifications API."""

import asyncio
import os
from datetime import date
from urllib.parse import urlparse
from uuid import uuid4

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.api.routes import notifications as notifications_route
from app.api.routes import search as search_route
from app.core.permissions import get_current_active_user
from app.database.base import Base
from app.dependencies import get_db
from app.models.event import Event
from app.models.notification import Notification
from app.models.user import User

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")


def test_search_escape_like():
    assert search_route._escape_like("100%_test\\x") == "100\\%\\_test\\\\x"


def test_search_rejects_invalid_date_order():
    app = FastAPI()
    app.include_router(search_route.router)

    async def dummy_db():
        yield None

    app.dependency_overrides[get_db] = dummy_db
    with TestClient(app) as client:
        resp = client.get("/search?start_from=2027-05-10&start_to=2027-05-01")
        assert resp.status_code == 422


@pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")
def test_search_and_notifications_postgres_end_to_end():
    parsed = urlparse(TEST_DATABASE_URL)
    if parsed.hostname not in {"127.0.0.1", "localhost"} or parsed.port != 55432:
        raise RuntimeError("Refusing non-isolated DB URL")

    async def run():
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        maker = async_sessionmaker(engine, expire_on_commit=False)

        async with maker() as db:
            u1 = User(name="Notif User 1", email=f"notif1-{uuid4().hex[:8]}@example.test", hashed_password="x", role="user")
            u2 = User(name="Notif User 2", email=f"notif2-{uuid4().hex[:8]}@example.test", hashed_password="x", role="user")
            ev = Event(
                title=f"Searchable 100%_Hack {uuid4().hex[:6]}",
                description="Pune developer event",
                category="Hackathon",
                event_type="hackathon",
                tags=["AI", "SearchTest"],
                city="Pune",
                format="offline",
                organizer="COEP Test Club",
                prize_pool="INR 50,000",
                start_date=date(2027, 8, 1),
                status="published",
            )
            db.add_all([u1, u2, ev])
            await db.commit()
            await db.refresh(u1)
            await db.refresh(u2)
            await db.refresh(ev)

            n1 = Notification(
                user_id=u1.id,
                type="deadline",
                title="Deadline Soon",
                message="Register before Aug 1.",
                related_event_id=ev.id,
                priority="high",
                dedupe_key=f"ev-{ev.id}-24h",
            )
            db.add(n1)
            await db.commit()
            await db.refresh(n1)
            u1_id, u2_id, ev_id, n1_id = u1.id, u2.id, ev.id, n1.id

            # Duplicate dedupe_key for same user must fail constraint.
            db.add(
                Notification(
                    user_id=u1_id,
                    type="deadline",
                    title="Dup",
                    message="Dup",
                    priority="high",
                    dedupe_key=f"ev-{ev_id}-24h",
                )
            )
            with pytest.raises(IntegrityError):
                await db.commit()
            await db.rollback()
            u1 = await db.get(User, u1_id)
            u2 = await db.get(User, u2_id)

            current_user = u1
            app = FastAPI()
            app.include_router(search_route.router)
            app.include_router(notifications_route.router)

            async def override_db():
                async with maker() as session:
                    yield session

            async def override_user():
                return current_user

            app.dependency_overrides[get_db] = override_db
            app.dependency_overrides[get_current_active_user] = override_user

            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                # Search with literal wildcard characters
                r_search = await client.get("/search", params={"q": "100%_Hack", "city": "Pune", "tag": "SearchTest", "has_prize": "true"})
                assert r_search.status_code == 200
                body = r_search.json()
                assert body["engine"] == "postgresql"
                assert any(item["id"] == str(ev_id) for item in body["data"])

                # User 1 sees unread notification
                r_list = await client.get("/notifications")
                assert r_list.status_code == 200
                assert r_list.json()["unread_count"] >= 1
                assert any(item["id"] == str(n1_id) for item in r_list.json()["data"])

                # User 2 cannot read/mark/delete User 1's notification
                current_user = u2
                assert (await client.post(f"/notifications/{n1_id}/read")).status_code == 404
                assert (await client.delete(f"/notifications/{n1_id}")).status_code == 404

                # User 1 marks read & deletes
                current_user = u1
                r_read = await client.post(f"/notifications/{n1_id}/read")
                assert r_read.status_code == 200 and r_read.json()["is_read"] is True
                assert (await client.get("/notifications/unread-count")).json()["unread_count"] == 0
                assert (await client.delete(f"/notifications/{n1_id}")).status_code == 204

            # Cleanup
            for model, obj_id in ((Event, ev_id), (User, u1_id), (User, u2_id)):
                db_obj = await db.get(model, obj_id)
                if db_obj is not None:
                    await db.delete(db_obj)
            await db.commit()
        await engine.dispose()

    asyncio.run(run())
