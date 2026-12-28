"""Tests for Workstream C: AI Coach provider abstraction and honest fallback modes."""

from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.routes import chat as chat_route
from app.dependencies import get_current_user_id_optional, get_db


def _make_client() -> TestClient:
    app = FastAPI()
    app.include_router(chat_route.router)

    async def _no_user():
        return None

    async def _no_db():
        yield None

    app.dependency_overrides[get_current_user_id_optional] = _no_user
    app.dependency_overrides[get_db] = _no_db
    return TestClient(app)


def _msg(text: str = "How should I prepare for a Pune hackathon?") -> dict:
    return {"message": text, "history": []}


def test_chat_demo_mode_without_keys():
    with (
        patch.object(chat_route.settings, "OPENAI_API_KEY", None),
        patch.object(chat_route.settings, "GEMINI_API_KEY", None),
        _make_client() as client,
    ):
        resp = client.post("/api/chat", json=_msg())
        assert resp.status_code == 200
        body = resp.json()
        assert body["mode"] == "demo"
        assert body["provider"] == "demo"
        assert "40%" not in body["text"]


def test_chat_openai_success_mode_api():
    with (
        patch.object(chat_route.settings, "OPENAI_API_KEY", "sk-test-only"),
        patch.object(chat_route.settings, "GEMINI_API_KEY", None),
        patch.object(chat_route, "_call_openai", new=AsyncMock(return_value="Real OpenAI guidance.")),
        _make_client() as client,
    ):
        resp = client.post("/api/chat", json=_msg())
        assert resp.status_code == 200
        body = resp.json()
        assert body["mode"] == "api"
        assert body["provider"] == "openai"
        assert body["text"] == "Real OpenAI guidance."


def test_chat_gemini_success_mode_api():
    with (
        patch.object(chat_route.settings, "OPENAI_API_KEY", None),
        patch.object(chat_route.settings, "GEMINI_API_KEY", "gemini-test-only"),
        patch.object(chat_route, "_call_gemini", new=AsyncMock(return_value="Real Gemini guidance.")),
        _make_client() as client,
    ):
        resp = client.post("/api/chat", json=_msg())
        assert resp.status_code == 200
        body = resp.json()
        assert body["mode"] == "api"
        assert body["provider"] == "gemini"
        assert body["text"] == "Real Gemini guidance."


def test_chat_provider_outage_returns_unavailable():
    with (
        patch.object(chat_route.settings, "OPENAI_API_KEY", "sk-test-only"),
        patch.object(chat_route.settings, "GEMINI_API_KEY", None),
        patch.object(chat_route, "_call_openai", new=AsyncMock(side_effect=TimeoutError("timeout"))),
        _make_client() as client,
    ):
        resp = client.post("/api/chat", json=_msg())
        assert resp.status_code == 200
        body = resp.json()
        assert body["mode"] == "unavailable"
        assert body["provider"] == "openai"


def test_chat_rejects_empty_and_oversized_messages():
    with _make_client() as client:
        assert client.post("/api/chat", json=_msg("")).status_code == 422
        assert client.post("/api/chat", json=_msg("x" * 2001)).status_code == 422
        resp = client.post("/api/chat", json=_msg("   "))
        assert resp.status_code == 200
        assert "non-empty" in resp.json()["text"].lower()
