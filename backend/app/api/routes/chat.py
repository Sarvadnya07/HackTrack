"""
HackTrack Backend — Chat AI Route
POST /api/chat — Receive user message, return AI-generated career coaching response.
"""

from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

from app.config import settings
from app.dependencies import OptionalAuthenticatedUserDep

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


# ─── Local mock response generator ───────────────────────────

def _build_mock_response(message: str) -> ChatResponseMessage:
    """Generate a contextual mock response for offline/dev mode."""
    msg_lower = message.lower()

    if "ai engineer" in msg_lower or "machine learning" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="To become an AI Engineer in the Pune tech ecosystem, here is your accelerated 2026 roadmap:",
            roadmapNodes=[
                "1. Advanced Python & PyTorch fundamentals",
                "2. VectorDB & LangChain RAG pipeline architecture",
                "3. Model fine-tuning & quantization techniques",
                "4. Compete in Pune AI Buildathons to build portfolio",
            ],
            actions=[{"label": "Explore AI Hackathons", "href": "/discover"}],
            timestamp=datetime.utcnow().isoformat(),
        )
    elif "placement" in msg_lower or "sppu" in msg_lower or "internship" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="Pune campus recruiters at PICT, COEP, and MIT-WPU are prioritizing Full-Stack and High-Performance backend skills:",
            roadmapNodes=[
                "1. Next.js 15 & System Design patterns",
                "2. PostgreSQL performance tuning & indexing",
                "3. Docker & Kubernetes orchestration basics",
                "4. Contribute to open-source for portfolio proof",
            ],
            actions=[{"label": "View Placement Drives", "href": "/internships"}],
            timestamp=datetime.utcnow().isoformat(),
        )
    elif "hackathon" in msg_lower or "resume" in msg_lower:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text="Based on our Pune Talent Indices, competing in 'Pune Tech Nexus' and 'SPPU Digital Odyssey' will boost your resume score by 40%! Here's why:",
            roadmapNodes=[
                "A. Hackathons demonstrate real-world delivery under pressure",
                "B. Team projects show collaboration & communication skills",
                "C. Public GitHub repos serve as live proof of work",
            ],
            actions=[
                {"label": "Add to Radar", "href": "/dashboard"},
                {"label": "Analyze Resume Match", "href": "/career"},
            ],
            timestamp=datetime.utcnow().isoformat(),
        )
    else:
        return ChatResponseMessage(
            id=str(uuid.uuid4()),
            text=f'Based on your query "{message}", I recommend this optimized growth path for the Pune developer ecosystem:',
            roadmapNodes=[
                "Step A: Consolidate backend fundamentals (Rust/Go/Python)",
                "Step B: Deploy 3 production-grade projects with CI/CD",
                "Step C: Join a Pune interest guild and attend meetups",
                "Step D: Build a public portfolio with measurable metrics",
            ],
            actions=[{"label": "Browse Guild Networks", "href": "/global-community"}],
            timestamp=datetime.utcnow().isoformat(),
        )


# ─── Route ────────────────────────────────────────────────────

@router.post("/chat", response_model=ChatResponseMessage)
async def chat(
    body: ChatRequest,
    user: OptionalAuthenticatedUserDep,
) -> ChatResponseMessage:
    """
    AI Career Coach chat endpoint.
    In production: routes to OpenAI / Gemini with RAG context.
    In development: returns high-quality mock responses.
    """
    if settings.OPENAI_API_KEY or settings.GEMINI_API_KEY:
        # TODO: Implement real LLM call with RAG retrieval from PGVector
        # For now fall through to mock
        pass

    # Return context-aware mock response
    return _build_mock_response(body.message)
