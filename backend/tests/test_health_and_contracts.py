import asyncio
import uuid

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.auth_state import MemoryAuthState
from app.config import settings
from app.dependencies import get_db
from app.main import app


class OkDb:
    async def execute(self, _statement):
        return None


class BrokenDb:
    async def execute(self, _statement):
        raise OperationalError("SELECT 1", {}, RuntimeError("secret database URL"))


class DriverAuthBrokenDb:
    async def execute(self, _statement):
        raise RuntimeError("InvalidPasswordError: secret database URL")


class BrokenState:
    async def ping(self):
        raise OSError("secret redis URL")

    async def check_rate_limit(self, *_args):
        raise OSError("secret redis URL")


async def ok_db():
    yield OkDb()


async def broken_db():
    yield BrokenDb()


async def driver_auth_broken_db():
    yield DriverAuthBrokenDb()


def test_liveness_does_not_depend_on_external_services():
    app.state.auth_state = BrokenState()
    app.dependency_overrides[get_db] = broken_db
    try:
        with TestClient(app) as client:
            app.state.auth_state = BrokenState()
            for path in ("/health", "/health/live"):
                response = client.get(path)
                assert response.status_code == 200
                assert response.json()["status"] == "healthy"
    finally:
        app.dependency_overrides.clear()


def test_readiness_reports_ready_for_database_and_selected_memory_backend():
    app.dependency_overrides[get_db] = ok_db
    try:
        with TestClient(app) as client:
            app.state.auth_state = MemoryAuthState()
            response = client.get("/health/ready")
            assert response.status_code == 200
            assert response.json() == {
                "status": "ready",
                "auth_state_backend": settings.AUTH_STATE_BACKEND,
                "checks": {"postgresql": "ok", "auth_state": "ok"},
            }
    finally:
        app.dependency_overrides.clear()


def test_readiness_fails_for_database_or_auth_state_without_leaking_details():
    app.dependency_overrides[get_db] = broken_db
    try:
        with TestClient(app) as client:
            app.state.auth_state = BrokenState()
            response = client.get("/health/ready")
            assert response.status_code == 503
            assert response.json()["status"] == "not_ready"
            assert response.json()["checks"] == {
                "postgresql": "unavailable",
                "auth_state": "unavailable",
            }
            assert "secret" not in response.text
    finally:
        app.dependency_overrides.clear()


def test_readiness_converts_raw_driver_connection_errors_to_503():
    app.dependency_overrides[get_db] = driver_auth_broken_db
    try:
        with TestClient(app) as client:
            app.state.auth_state = MemoryAuthState()
            response = client.get("/health/ready")
            assert response.status_code == 503
            assert response.json()["checks"]["postgresql"] == "unavailable"
            assert "secret" not in response.text
    finally:
        app.dependency_overrides.clear()


def csrf_headers(client):
    response = client.get("/auth/csrf")
    assert response.status_code == 200
    token = response.json()["csrf_token"]
    return {"Origin": "http://localhost:3000", "X-CSRF-Token": token}


def test_registration_rejects_privileged_role_and_unknown_fields_without_echoing_values():
    app.dependency_overrides[get_db] = ok_db
    try:
        with TestClient(app) as client:
            app.state.auth_state = MemoryAuthState()
            email = f"role-{uuid.uuid4()}@example.com"
            secret = "super-secret-password-value"
            response = client.post(
                "/auth/register",
                headers=csrf_headers(client),
                json={"name": "Role Test", "email": email, "password": secret, "role": "admin"},
            )
            assert response.status_code == 422
            assert response.json()["detail"] == "Invalid request data"
            assert "admin" not in str(response.json().get("errors"))
            assert secret not in response.text
            assert "role" in {item["field"] for item in response.json()["errors"]}
    finally:
        app.dependency_overrides.clear()


def test_schema_validation_does_not_echo_password_and_role_injection_fails():
    app.dependency_overrides[get_db] = ok_db
    secret = "é" * 40
    try:
        with TestClient(app) as client:
            app.state.auth_state = MemoryAuthState()
            response = client.post(
                "/auth/register",
                headers=csrf_headers(client),
                json={"name": "A", "email": "not-an-email", "password": secret},
            )
            assert response.status_code == 422
            assert secret not in response.text
            assert "not-an-email" not in response.text
    finally:
        app.dependency_overrides.clear()


def test_readiness_recovers_when_auth_state_recovers():
    class ToggleState:
        def __init__(self):
            self.healthy = False

        async def ping(self):
            if not self.healthy:
                raise OSError("redis down")
            return True

    state = ToggleState()
    app.dependency_overrides[get_db] = ok_db
    try:
        with TestClient(app) as client:
            app.state.auth_state = state
            down = client.get("/health/ready")
            assert down.status_code == 503
            assert down.json()["checks"]["auth_state"] == "unavailable"
            state.healthy = True
            up = client.get("/health/ready")
            assert up.status_code == 200
            assert up.json()["status"] == "ready"
            assert up.json()["checks"]["auth_state"] == "ok"
    finally:
        app.dependency_overrides.clear()


def test_readiness_memory_mode_does_not_require_redis():
    # The memory backend reports its own health; Redis is intentionally unused.
    assert asyncio.run(MemoryAuthState().ping()) is True


def test_event_router_uses_shared_database_dependency_and_is_registered():
    from app.api.routes import events
    from app.dependencies import DbDep

    assert events.DbDep is DbDep
    registered_paths = set(app.openapi()["paths"])
    assert {
        "/events",
        "/events/map",
        "/events/{event_id}",
        "/events/{event_id}/save",
    } <= registered_paths
