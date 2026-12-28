"""
HackTrack Backend — Chat AI Route
POST /api/chat — Context-aware AI Career Coach supporting OpenAI and Google Gemini.

Provider keys stay strictly server-side. When no provider key is configured,
responses fall back cleanly to labeled `mode="demo"` guidance. When a configured
provider call fails or times out, responses return `mode="unavailable"` rather
than fabricating AI output.
"""

import logging
import uuid
from datetime import datetime, timezone
from typing import Literal

import httpx
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.config import settings
from app.dependencies import OptionalUserIdDep

router = APIRouter(prefix="/api", tags=["ai-chat"])
logger = logging.getLogger("hacktrack.chat")

_PROVIDER_TIMEOUT_SECONDS = 15.0
_MAX_HISTORY_TURNS = 6
_SYSTEM_PROMPT = (
    "You are HackTrack AI Career Coach, helping developers discover hackathons, "
    "workshops, internships, and learning paths in Pune, Maharashtra and globally. "
    "Be concise, practical, and honest. Never invent specific upcoming event dates, "
    "prize pools, or fake resume score percentages."
)


class ChatMessageIn(BaseModel):
    id: str = Field(max_length=128)
    sender: Literal["user", "ai"]
    text: str = Field(min_length=1, max_length=2000)
    timestamp: str = Field(max_length=64)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatMessageIn] = Field(default_factory=list, max_length=20)


class ChatResponseMessage(BaseModel):
    id: str
    sender: str = "ai"
    text: str
    roadmapNodes: list[str] = []
    actions: list[dict] = []
    timestamp: str
    mode: Literal["api", "demo", "unavailable"] = "demo"
    provider: Literal["openai", "gemini", "demo"] | None = "demo"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _build_demo_response(message: str) -> ChatResponseMessage:
    """Return clearly labeled demo guidance when no live LLM key is configured."""
    msg_lower = message.lower()

    if "ai engineer" in msg_lower or "machine learning" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="To build toward an AI Engineer role in the Pune tech ecosystem, here is a suggested learning roadmap (demo guidance — live LLM is not connected):",
            roadmapNodes=[
                "1. Advanced Python & PyTorch fundamentals",
                "2. VectorDB & RAG pipeline architecture",
                "3. Model fine-tuning & quantization techniques",
                "4. Compete in Pune AI Buildathons to build portfolio",
            ],
            actions=[{"label": "Explore AI Hackathons", "href": "/discover"}],
            timestamp=_now_iso(),
            mode="demo",
            provider="demo",
        )
    if "placement" in msg_lower or "sppu" in msg_lower or "internship" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="Pune campus recruiters commonly look for Full-Stack and Backend fundamentals. Suggested focus areas (demo guidance — live LLM is not connected):",
            roadmapNodes=[
                "1. Next.js & System Design patterns",
                "2. PostgreSQL performance tuning & indexing",
                "3. Docker & container orchestration basics",
                "4. Contribute to open-source for portfolio proof",
            ],
            actions=[{"label": "View Discover", "href": "/discover"}],
            timestamp=_now_iso(),
            mode="demo",
            provider="demo",
        )
    if "hackathon" in msg_lower or "resume" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="Participating in hackathons can strengthen your portfolio with concrete shipped projects (demo guidance — live LLM is not connected):",
            roadmapNodes=[
                "A. Hackathons demonstrate real-world delivery under pressure",
                "B. Team projects show collaboration & communication skills",
                "C. Public GitHub repos serve as live proof of work",
            ],
            actions=[
                {"label": "Discover Events", "href": "/discover"},
                {"label": "Open Saved Events", "href": "/dashboard"},
            ],
            timestamp=_now_iso(),
            mode="demo",
            provider="demo",
        )
    return ChatResponseMessage(
        id=str(uuid.uuid4()),
        text=f'Based on your query "{message}", here is a general growth path for the Pune developer ecosystem (demo guidance — live LLM is not connected):',
        roadmapNodes=[
            "Step A: Consolidate backend fundamentals (Python/Go/TypeScript)",
            "Step B: Deploy production-grade projects with automated tests and CI/CD",
            "Step C: Join a Pune developer community and attend local meetups",
            "Step D: Build a public portfolio documenting what you shipped",
        ],
        actions=[{"label": "Browse Events", "href": "/discover"}],
        timestamp=_now_iso(),
        mode="demo",
        provider="demo",
    )


async def _call_openai(message: str, history: list[ChatMessageIn]) -> str:
    messages = [{"role": "system", "content": _SYSTEM_PROMPT}]
    for item in history[-_MAX_HISTORY_TURNS:]:
        role = "user" if item.sender == "user" else "assistant"
        messages.append({"role": role, "content": item.text})
    messages.append({"role": "user", "content": message})

    headers = {
        "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {"model": settings.AI_MODEL, "messages": messages, "temperature": 0.4}
    async with httpx.AsyncClient(timeout=_PROVIDER_TIMEOUT_SECONDS) as client:
        response = await client.post("https://api.openai.com/v1/chat/completions", headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()
    content = data["choices"][0]["message"]["content"]
    if not isinstance(content, str) or not content.strip():
        raise ValueError("Empty completion from OpenAI")
    return content.strip()


async def _call_gemini(message: str, history: list[ChatMessageIn]) -> str:
    contents = []
    for item in history[-_MAX_HISTORY_TURNS:]:
        role = "user" if item.sender == "user" else "model"
        contents.append({"role": role, "parts": [{"text": item.text}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    params = {"key": settings.GEMINI_API_KEY}
    payload = {
        "system_instruction": {"parts": [{"text": _SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.4},
    }
    async with httpx.AsyncClient(timeout=_PROVIDER_TIMEOUT_SECONDS) as client:
        response = await client.post(url, params=params, json=payload)
        response.raise_for_status()
        data = response.json()
    parts = data["candidates"][0]["content"]["parts"]
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    if not text:
        raise ValueError("Empty completion from Gemini")
    return text


def _unavailable_response(provider: Literal["openai", "gemini"]) -> ChatResponseMessage:
    return ChatResponseMessage(
        id=str(uuid.uuid4()),
        text=f"The configured AI provider ({provider}) is currently unavailable or timed out. Please try again shortly.",
        actions=[{"label": "Discover Events", "href": "/discover"}],
        timestamp=_now_iso(),
        mode="unavailable",
        provider=provider,
    )


@router.post("/chat", response_model=ChatResponseMessage)
async def chat(
    body: ChatRequest,
    user_id: OptionalUserIdDep,
) -> ChatResponseMessage:
    """AI Career Coach chat endpoint with OpenAI/Gemini support and honest fallback."""
    cleaned_message = body.message.strip()
    if not cleaned_message:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="Please enter a non-empty question so I can help.",
            timestamp=_now_iso(),
            mode="demo",
            provider="demo",
        )

    if settings.OPENAI_API_KEY:
        try:
            text = await _call_openai(cleaned_message, body.history)
            return ChatResponseMessage(
                id=str(uuid.uuid4()),
                text=text,
                timestamp=_now_iso(),
                mode="api",
                provider="openai",
            )
        except Exception as exc:  # noqa: BLE001 - provider boundary
            logger.warning("OpenAI chat call failed: %s", type(exc).__name__)
            return _unavailable_response("openai")

    if settings.GEMINI_API_KEY:
        try:
            text = await _call_gemini(cleaned_message, body.history)
            return ChatResponseMessage(
                id=str(uuid.uuid4()),
                text=text,
                timestamp=_now_iso(),
                mode="api",
                provider="gemini",
            )
        except Exception as exc:  # noqa: BLE001 - provider boundary
            logger.warning("Gemini chat call failed: %s", type(exc).__name__)
            return _unavailable_response("gemini")

    return _build_demo_response(cleaned_message)
