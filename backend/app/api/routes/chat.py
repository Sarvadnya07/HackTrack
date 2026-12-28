"""
HackTrack Backend — Chat AI Route
POST /api/chat — Receive user message, return AI-generated career coaching response.
"""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel

from app.config import settings
from app.dependencies import OptionalUserIdDep

router = APIRouter(prefix="/api", tags=["ai-chat"])


# ─── Request / Response Models ────────────────────────────────

class ChatMessageIn(BaseModel):
    id: str
    sender: str
    text: str
    timestamp: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessageIn] = []


class ChatResponseMessage(BaseModel):
    id: str
    sender: str = "ai"
    text: str
    roadmapNodes: list[str] = []
    actions: list[dict] = []
    timestamp: str
    mode: str = "demo"


# ─── Local mock response generator ───────────────────────────

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _build_mock_response(message: str) -> ChatResponseMessage:
    """Generate a contextual demo response when live LLM integration is not configured."""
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
        )
    elif "placement" in msg_lower or "sppu" in msg_lower or "internship" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="Pune campus recruiters commonly look for Full-Stack and Backend fundamentals. Suggested focus areas (demo guidance — live LLM is not connected):",
            roadmapNodes=[
                "1. Next.js & System Design patterns",
                "2. PostgreSQL performance tuning & indexing",
                "3. Docker & container orchestration basics",
                "4. Contribute to open-source for portfolio proof",
            ],
            actions=[{"label": "View Internships", "href": "/internships"}],
            timestamp=_now_iso(),
            mode="demo",
        )
    elif "hackathon" in msg_lower or "resume" in msg_lower:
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
        )
    else:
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
        )


# ─── Route ────────────────────────────────────────────────────

@router.post("/chat", response_model=ChatResponseMessage)
async def chat(
    body: ChatRequest,
    user_id: OptionalUserIdDep,
) -> ChatResponseMessage:
    """
    AI Career Coach chat endpoint.
    In production: routes to OpenAI / Gemini with RAG context.
    In development: returns high-quality mock responses.
    """
    if settings.OPENAI_API_KEY or settings.GEMINI_API_KEY:
        # Live LLM/RAG integration is not implemented yet; return labeled demo guidance.
        pass

    return _build_mock_response(body.message)
