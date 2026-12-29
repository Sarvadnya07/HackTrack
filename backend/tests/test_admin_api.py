import uuid
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError, ProgrammingError

from app.api.routes import admin
from app.auth_state import MemoryAuthState
from app.dependencies import get_current_authenticated_user, get_db


class ScalarRows:
    def __init__(self, rows):
        self.rows = rows

    def all(self):
        return self.rows


class Result:
    def __init__(self, *, value=None, rows=None):
        self.value = value
        self.rows = rows or []

    def scalar_one(self):
        return self.value

    def scalar_one_or_none(self):
        return self.value

    def scalars(self):
        return ScalarRows(self.rows)


def find_uuid(value):
    if isinstance(value, uuid.UUID):
        return value
    if isinstance(value, dict):
        for item in value.values():
            found = find_uuid(item)
            if found:
                return found
    return None


class FakeDb:
    def __init__(self, users):
        self.users = users

    async def execute(self, statement):
        sql = str(statement).lower()
        if "count(" in sql:
            return Result(value=len(self.users))
        if "where" in sql:
            params = statement.compile().params
            user_id = next((find_uuid(value) for value in params.values() if find_uuid(value)), None)
            return Result(value=next((user for user in self.users if user.id == user_id), None))
        values = list(statement.compile().params.values())
        limit, offset = (values[-2], values[-1]) if " limit " in sql else (len(self.users), 0)
        return Result(rows=list(self.users)[int(offset):int(offset) + int(limit)])


def user_record(role, active=True):
    user = type("UserRecord", (), {})()
    user.id = uuid.uuid4()
    user.name = "Person"
    user.email = f"{role}-{user.id}@example.test"
    user.role = role
    user.is_active = active
    user.is_verified = True
    user.created_at = datetime.now(timezone.utc)
    user.hashed_password = "must-never-leak"
    return user


@pytest.fixture
def admin_client():
    users = [user_record("admin"), user_record("user"), user_record("super_admin")]
    db = FakeDb(users)
    app = FastAPI()
    app.state.auth_state = MemoryAuthState()
    app.include_router(admin.router)

    async def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    return app, users


def request_as(app, user):
    async def override_user():
        return user

    app.dependency_overrides[get_current_authenticated_user] = override_user


def test_admin_users_rejects_anonymous_request(admin_client):
    app, _users = admin_client
    with TestClient(app) as client:
        response = client.get("/admin/users")
    assert response.status_code == 401


def test_admin_users_rejects_normal_user(admin_client):
    app, users = admin_client
    request_as(app, next(user for user in users if user.role == "user"))
    with TestClient(app) as client:
        response = client.get("/admin/users")
    assert response.status_code == 403


def test_admin_users_rejects_deactivated_admin(admin_client):
    app, users = admin_client
    inactive = user_record("admin", active=False)
    users.append(inactive)
    request_as(app, inactive)
    with TestClient(app) as client:
        response = client.get("/admin/users")
    assert response.status_code == 401


def test_admin_users_rejects_invalid_role(admin_client):
    app, users = admin_client
    invalid = user_record("superuser")
    users.append(invalid)
    request_as(app, invalid)
    with TestClient(app) as client:
        response = client.get("/admin/users")
    assert response.status_code == 403


@pytest.mark.parametrize("role", ["admin", "super_admin"])
def test_admin_users_accepts_authorized_roles_and_returns_safe_paginated_fields(admin_client, role):
    app, users = admin_client
    request_as(app, next(user for user in users if user.role == role))
    with TestClient(app) as client:
        response = client.get("/admin/users?page=1&limit=2")
    assert response.status_code == 200
    body = response.json()
    assert body["page"] == 1 and body["limit"] == 2
    assert body["total"] == len(users)
    assert body["has_next"] is (len(users) > 2)
    assert len(body["data"]) == 2
    expected = {"id", "name", "email", "role", "is_active", "is_verified", "created_at"}
    for item in body["data"]:
        assert set(item) == expected
        assert "hashed_password" not in item
        assert "must-never-leak" not in response.text


def test_admin_users_returns_503_on_db_outage_and_timeout_without_leaking_details(admin_client):
    app, users = admin_client
    request_as(app, next(user for user in users if user.role == "admin"))

    class OutageDb:
        def __init__(self, exc):
            self.exc = exc
            self.calls = 0

        async def execute(self, statement):
            self.calls += 1
            sql = str(statement).lower()
            if "where" in sql:
                admin_user = next(user for user in users if user.role == "admin")
                return Result(value=admin_user)
            raise self.exc

        async def rollback(self):
            return None

    for exc in (
        OperationalError("SELECT count(*) FROM users", {}, RuntimeError("postgresql://user:secret@host/db")),
        TimeoutError("db timeout"),
    ):
        async def override_outage(current_exc=exc):
            yield OutageDb(current_exc)

        app.dependency_overrides[get_db] = override_outage
        with TestClient(app) as client:
            response = client.get("/admin/users")
        assert response.status_code == 503
        assert response.headers["Retry-After"] == "5"
        assert "postgresql://" not in response.text
        assert "SELECT" not in response.text

    async def override_prog_err():
        yield OutageDb(ProgrammingError("SELECT bad", {}, RuntimeError("bad sql")))

    app.dependency_overrides[get_db] = override_prog_err
    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/admin/users")
    assert response.status_code == 500


def test_admin_sources_enforces_rbac_and_returns_catalog(admin_client):
    app, users = admin_client
    with TestClient(app) as client:
        assert client.get("/admin/sources").status_code == 401

    request_as(app, next(user for user in users if user.role == "user"))
    with TestClient(app) as client:
        assert client.get("/admin/sources").status_code == 403

    request_as(app, next(user for user in users if user.role == "admin"))
    with TestClient(app) as client:
        response = client.get("/admin/sources")
    assert response.status_code == 200
    assert response.headers.get("cache-control") == "no-store"
    names = {item["name"] for item in response.json()}
    assert {"kaggle", "devpost", "townscript", "pune_college", "ics_feed", "unstop"}.issubset(names)


def test_admin_audit_logs_enforces_rbac_and_returns_entries(admin_client):
    app, users = admin_client
    audit_row = type("AuditRow", (), {})()
    audit_row.id = uuid.uuid4()
    audit_row.actor_label = "admin@hacktrack-qa.com"
    audit_row.action = "submission.approve"
    audit_row.target_type = "event_submission"
    audit_row.target_id = uuid.uuid4()
    audit_row.created_at = datetime.now(timezone.utc)

    class AuditDb:
        async def execute(self, statement):
            sql = str(statement).lower()
            if "count(" in sql:
                return Result(value=1)
            if "from admin_audit_logs" in sql:
                return Result(rows=[audit_row])
            params = statement.compile().params
            user_id = next((find_uuid(value) for value in params.values() if find_uuid(value)), None)
            return Result(value=next((user for user in users if user.id == user_id), None))

    async def override_audit_db():
        yield AuditDb()

    app.dependency_overrides[get_db] = override_audit_db

    with TestClient(app) as client:
        assert client.get("/admin/audit-logs").status_code == 401

    request_as(app, next(user for user in users if user.role == "user"))
    with TestClient(app) as client:
        assert client.get("/admin/audit-logs").status_code == 403

    request_as(app, next(user for user in users if user.role == "admin"))
    with TestClient(app) as client:
        response = client.get("/admin/audit-logs?limit=10")
    assert response.status_code == 200
    assert response.headers.get("cache-control") == "no-store"
    body = response.json()
    assert body["total"] == 1
    assert len(body["data"]) == 1
    assert body["data"][0]["action"] == "submission.approve"
    assert body["data"][0]["actor_label"] == "admin@hacktrack-qa.com"


def test_admin_jobs_list_and_manual_trigger_enforce_rbac_and_audit(admin_client, monkeypatch):
    app, users = admin_client
    added_records = []

    class JobDb:
        async def execute(self, statement):
            params = statement.compile().params
            user_id = next((find_uuid(value) for value in params.values() if find_uuid(value)), None)
            return Result(value=next((user for user in users if user.id == user_id), None))

        def add(self, obj):
            added_records.append(obj)

        async def commit(self):
            return None

        async def rollback(self):
            return None

    async def override_job_db():
        yield JobDb()

    async def fake_run_job(db, job_name, fn, **kwargs):
        assert job_name == "detect_stale_events"
        assert kwargs.get("max_retries") == 0
        run = type("FakeRun", (), {})()
        run.id = uuid.uuid4()
        run.job_name = job_name
        run.status = "succeeded"
        run.attempts = 1
        run.duration_ms = 12
        run.summary = {"events_marked_completed": 0}
        run.error = None
        return run

    monkeypatch.setattr(admin, "run_job", fake_run_job)
    app.dependency_overrides[get_db] = override_job_db

    with TestClient(app) as client:
        assert client.get("/admin/jobs").status_code == 401
        assert client.post("/admin/jobs/detect_stale_events/run").status_code == 401

    request_as(app, next(user for user in users if user.role == "user"))
    with TestClient(app) as client:
        assert client.get("/admin/jobs").status_code == 403
        assert client.post("/admin/jobs/detect_stale_events/run").status_code == 403

    admin_user = next(user for user in users if user.role == "admin")
    request_as(app, admin_user)
    with TestClient(app) as client:
        list_resp = client.get("/admin/jobs")
        assert list_resp.status_code == 200
        assert list_resp.headers.get("cache-control") == "no-store"
        assert "detect_stale_events" in list_resp.json()
        assert "ingest_devpost" in list_resp.json()

        missing_resp = client.post("/admin/jobs/does_not_exist/run")
        assert missing_resp.status_code == 404

        run_resp = client.post("/admin/jobs/detect_stale_events/run")
        assert run_resp.status_code == 200
        assert run_resp.headers.get("cache-control") == "no-store"
        payload = run_resp.json()
        assert payload["job_name"] == "detect_stale_events"
        assert payload["status"] == "succeeded"
        assert payload["summary"] == {"events_marked_completed": 0}

    assert len(added_records) == 1
    assert added_records[0].action == "job.run_manual:detect_stale_events"
    assert added_records[0].actor_label == admin_user.email


def test_admin_job_trigger_returns_409_on_concurrent_lock(admin_client, monkeypatch):
    app, users = admin_client
    added_records = []

    class LockDb:
        async def execute(self, statement):
            params = statement.compile().params
            user_id = next((find_uuid(value) for value in params.values() if find_uuid(value)), None)
            return Result(value=next((user for user in users if user.id == user_id), None))

        def add(self, obj):
            added_records.append(obj)

        async def commit(self):
            return None

    async def override_lock_db():
        yield LockDb()

    async def locked_run_job(db, job_name, fn, **kwargs):
        run = type("LockedRun", (), {})()
        run.id = uuid.uuid4()
        run.job_name = job_name
        run.status = "failed"
        run.attempts = 1
        run.duration_ms = 0
        run.summary = None
        run.error = "skipped_concurrent_lock"
        return run

    monkeypatch.setattr(admin, "run_job", locked_run_job)
    app.dependency_overrides[get_db] = override_lock_db
    request_as(app, next(user for user in users if user.role == "admin"))

    with TestClient(app) as client:
        resp = client.post("/admin/jobs/detect_stale_events/run")
    assert resp.status_code == 409
    assert "already running" in resp.json()["detail"]
    assert added_records == []
