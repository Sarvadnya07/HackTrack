import asyncio
import uuid
from datetime import datetime, timezone

import pytest
from fastapi import HTTPException
from starlette.responses import Response

from app.api.routes.users import get_my_profile, update_my_profile
from app.models.user import User
from app.schemas.user import UserUpdate


def make_user() -> User:
    now = datetime.now(timezone.utc)
    return User(
        id=uuid.uuid4(),
        name="Profile User",
        email="profile@example.com",
        hashed_password="secret-hash-value",
        college=None,
        city=None,
        avatar_url=None,
        bio=None,
        github_url=None,
        linkedin_url=None,
        skills=[],
        role="user",
        is_active=True,
        is_verified=False,
        created_at=now,
        updated_at=now,
    )


class StubSession:
    def __init__(self, fail_commit=False):
        self.fail_commit = fail_commit
        self.commit_calls = 0
        self.rollback_calls = 0
        self.refresh_calls = 0

    async def commit(self):
        self.commit_calls += 1
        if self.fail_commit:
            raise RuntimeError("secret database URL and password")

    async def rollback(self):
        self.rollback_calls += 1

    async def refresh(self, _user):
        self.refresh_calls += 1


def test_get_my_profile_returns_safe_fields_and_no_store_header():
    user = make_user()
    response = Response()
    payload = asyncio.run(get_my_profile(response, user=user))
    data = payload.model_dump()
    assert data["id"] == user.id
    assert data["email"] == "profile@example.com"
    assert "hashed_password" not in data
    assert "secret-hash-value" not in str(data)
    assert response.headers["cache-control"] == "no-store"


def test_update_my_profile_persists_changes_and_returns_safe_payload():
    user = make_user()
    db = StubSession()
    body = UserUpdate(name="Updated Name", bio="New bio", skills=["Python", "FastAPI"], city="Pune")
    response = Response()
    payload = asyncio.run(update_my_profile(body, response, db, user=user))
    assert db.commit_calls == 1
    assert db.refresh_calls == 1
    assert db.rollback_calls == 0
    assert user.name == "Updated Name"
    assert user.bio == "New bio"
    assert user.skills == ["Python", "FastAPI"]
    assert user.city == "Pune"
    assert payload.name == "Updated Name"
    assert "hashed_password" not in payload.model_dump()
    assert response.headers["cache-control"] == "no-store"


def test_update_my_profile_no_op_does_not_write_to_database():
    user = make_user()
    user.bio = "Existing bio"
    user.skills = ["Python"]
    db = StubSession(fail_commit=True)
    body = UserUpdate(name="Profile User", bio="Existing bio", skills=["Python"])
    payload = asyncio.run(update_my_profile(body, Response(), db, user=user))
    assert db.commit_calls == 0
    assert db.rollback_calls == 0
    assert payload.name == "Profile User"
    assert user.bio == "Existing bio"


def test_update_my_profile_commit_failure_rolls_back_with_safe_503():
    user = make_user()
    db = StubSession(fail_commit=True)
    body = UserUpdate(bio="Will fail")
    with pytest.raises(HTTPException) as error:
        asyncio.run(update_my_profile(body, Response(), db, user=user))
    assert error.value.status_code == 503
    assert error.value.detail == "Profile service temporarily unavailable"
    assert "secret" not in str(error.value.detail)
    assert error.value.headers == {"Retry-After": "5"}
    assert db.commit_calls == 1
    assert db.rollback_calls == 1
