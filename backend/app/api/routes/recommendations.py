"""
HackTrack Backend — AI Recommendations Route
GET /recommendations — Returns AI-ranked personalized opportunities.
"""

from fastapi import APIRouter, Depends, Query
from typing import Optional
import uuid
from datetime import datetime, timedelta

from app.dependencies import OptionalUserIdDep, DbDep
from app.schemas.event import EventRead
# Using EventRead for simplicity as recommendations are basically ranked events for now.
# In a real app, this could return a generic RecommendationRead schema.

router = APIRouter(prefix="/recommendations", tags=["recommendations"])

@router.get("", response_model=list[EventRead])
async def get_recommendations(
    user_id: OptionalUserIdDep,
    db: DbDep,
    limit: int = Query(5, ge=1, le=20),
) -> list[EventRead]:
    """
    Get AI-ranked event/opportunity recommendations for the current user.
    If no user is authenticated, returns generalized trending events.
    In production, this would hit the vector DB (pgvector) to match user skills to event embeddings.
    """
    
    # MOCK implementation for immediate frontend integration
    # Returns 3 highly relevant mock events mimicking AI matching
    
    mock_events = [
        EventRead(
            id=uuid.uuid4(),
            title="MIT-WPU Hack Summit 2026",
            description="Premium hackathon with focus on AI and Web3.",
            category="AI / ML",
            tags=["Python", "PyTorch", "LLMs"],
            start_date=datetime.utcnow().date() + timedelta(days=14),
            end_date=datetime.utcnow().date() + timedelta(days=16),
            registration_deadline=datetime.utcnow() + timedelta(days=7),
            location="MIT-WPU Campus, Pune",
            is_virtual=False,
            prize_pool="$5,000",
            organizer="MIT-WPU",
            participants_count=350,
            status="open",
            relevance_score=0.98,
            created_at=datetime.utcnow()
        ),
        EventRead(
            id=uuid.uuid4(),
            title="Pune Rust/WASM Meetup",
            description="Deep dive into systems programming and WebAssembly.",
            category="Systems",
            tags=["Rust", "WASM", "Performance"],
            start_date=datetime.utcnow().date() + timedelta(days=5),
            end_date=datetime.utcnow().date() + timedelta(days=5),
            location="ThoughtWorks Pune",
            is_virtual=False,
            participants_count=120,
            status="upcoming",
            relevance_score=0.92,
            created_at=datetime.utcnow()
        ),
        EventRead(
            id=uuid.uuid4(),
            title="Solana Hyperdrive Pune Edition",
            description="Build the next generation of DeFi apps.",
            category="Web3",
            tags=["Solana", "Rust", "DeFi"],
            start_date=datetime.utcnow().date() + timedelta(days=30),
            end_date=datetime.utcnow().date() + timedelta(days=32),
            is_virtual=True,
            prize_pool="$50,000 Global",
            participants_count=1200,
            status="upcoming",
            relevance_score=0.85,
            created_at=datetime.utcnow()
        )
    ]
    
    return mock_events[:limit]
