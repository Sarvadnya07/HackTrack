"""Unit tests for PATCH /users/me/saved-events/{event_id} participation tracking."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.routes import users
from app.core.permissions import get_current_active_user
from app.dependencies import get_db
from app.schemas.saved_event import SavedEventUpdate


def _make_user():
    u = type("UserObj", (), {})()
    u.id = uuid.uuid4()
    u.name = "Dev User"
    u.email = "dev@hacktrack-qa.com"
    u.role = "user"
    u.is_active = True
    u.is_verified = True
    u.created_at = datetime.now(timezone.utc)
    return u


def _make_event(event_id: uuid.UUID, status: str = "published"):
    ev = type("EventObj", (), {})()
    ev.id = event_id
    ev.title = "Pune Systems Hackathon"
    ev.description = "Build resilient distributed systems."
    ev.organizer = "COEP"
    ev.organizer_url = None
    ev.category = "Hackathon"
    ev.event_type = "hackathon"
    ev.tags = ["systems"]
    ev.required_skills = ["Python"]
    ev.difficulty = "intermediate"
    ev.status = status
    ev.lifecycle_status = status
    ev.start_date = None
    ev.end_date = None
    ev.registration_deadline = None
    ev.timezone = "Asia/Kolkata"
    ev.format = "offline"
    ev.venue = "Main Hall"
    ev.address = None
    ev.location = "Pune"
    ev.city = "Pune"
    ev.state = "Maharashtra"
    ev.country = "India"
    ev.pincode = "411005"
    ev.latitude = None
    ev.longitude = None
    ev.coordinate_source = None
    ev.prize_pool = None
    ev.prize_pool_inr = None
    ev.prize_pool_usd = None
    ev.eligibility = None
    ev.registration_url = "https://example.org/register"
    ev.source_url = "https://example.org/event"
    ev.source_platform = "pune_college"
    ev.college_name = None
    ev.cover_image_url = None
    ev.participant_count = 0
    ev.max_participants = None
    ev.published_at = datetime.now(timezone.utc)
    ev.first_seen_at = datetime.now(timezone.utc)
    ev.last_verified_at = datetime.now(timezone.utc)
    ev.created_at = datetime.now(timezone.utc)
    ev.updated_at = datetime.now(timezone.utc)
    return ev


def _make_saved(user_id: uuid.UUID, event_id: uuid.UUID, status: str = "saved"):
    se = type("SavedObj", (), {})()
    se.id = uuid.uuid4()
    se.user_id = user_id
    se.event_id = event_id
    se.status = status
    se.created_at = datetime.now(timezone.utc)
    se.updated_at = datetime.now(timezone.utc)
    return se


def test_saved_event_update_schema_validates_statuses():
    for valid in ("interested", "saved", "applied", "participating", "completed", "not_pursuing"):
        assert SavedEventUpdate(saved_status=valid).saved_status == valid
    with pytest.raises(Exception):
        SavedEventUpdate(saved_status="submitted_automatically")  # type: ignore[arg-type]


def test_patch_saved_event_status_enforces_auth_ownership_and_updates(monkeypatch):
    user_a = _make_user()
    user_b = _make_user()
    event_id = uuid.uuid4()
    event = _make_event(event_id)
    store: dict[tuple[uuid.UUID, uuid.UUID], object] = {
        (user_a.id, event_id): _make_saved(user_a.id, event_id, "saved")
    }

    class FakeDb:
        async def flush(self):
            return None

        async def commit(self):
            return None

        async def rollback(self):
            return None

    async def fake_get_saved(self, user_id, ev_id):
        return store.get((user_id, ev_id))

    async def fake_get_event(self, ev_id):
        return event if ev_id == event_id else None

    monkeypatch.setattr(users.SavedEventRepository, "get_saved", fake_get_saved)
    monkeypatch.setattr(users.SavedEventRepository, "get_event", fake_get_event)

    app = FastAPI()
    app.include_router(users.router)

    async def override_db():
        yield FakeDb()

    app.dependency_overrides[get_db] = override_db

    # Anonymous rejected
    with TestClient(app) as client:
        assert client.patch(f"/users/me/saved-events/{event_id}", json={"saved_status": "applied"}).status_code in (401, 500)

    # User B cannot update User A's saved event (IDOR protection)
    app.dependency_overrides[get_current_active_user] = lambda: user_b
    with TestClient(app) as client:
        resp_b = client.patch(f"/users/me/saved-events/{event_id}", json={"saved_status": "applied"})
    assert resp_b.status_code == 404

    # Invalid status rejected
    app.dependency_overrides[get_current_active_user] = lambda: user_a
    with TestClient(app) as client:
        bad = client.patch(f"/users/me/saved-events/{event_id}", json={"saved_status": "bogus"})
    assert bad.status_code == 422

    # Owner succeeds with no-store header
    with TestClient(app) as client:
        ok = client.patch(f"/users/me/saved-events/{event_id}", json={"saved_status": "participating"})
    assert ok.status_code == 200
    assert ok.headers.get("cache-control") == "no-store"
    assert ok.json()["saved_status"] == "participating"
    assert store[(user_a.id, event_id)].status == "participating"
