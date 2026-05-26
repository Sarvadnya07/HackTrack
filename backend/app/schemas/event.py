"""
HackTrack Backend — Pydantic Schemas for Events
"""

import uuid
from datetime import datetime, date
from pydantic import BaseModel, HttpUrl, ConfigDict
from typing import Optional


class EventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: Optional[str] = None
    category: str
    tags: list[str] = []
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    registration_deadline: Optional[datetime] = None
    location: Optional[str] = None
    is_virtual: bool
    prize_pool: Optional[str] = None
    organizer: Optional[str] = None
    participants_count: int
    registration_url: Optional[str] = None
    source_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    status: str
    relevance_score: Optional[float] = None
    created_at: datetime


class EventCreate(BaseModel):
    title: str
    description: Optional[str] = None
    category: str
    tags: list[str] = []
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    registration_deadline: Optional[datetime] = None
    location: Optional[str] = None
    is_virtual: bool = True
    prize_pool: Optional[str] = None
    organizer: Optional[str] = None
    registration_url: Optional[str] = None
    source_url: Optional[str] = None
    cover_image_url: Optional[str] = None


class EventList(BaseModel):
    data: list[EventRead]
    total: int
    page: int
    limit: int
    has_next: bool


class SaveEventRequest(BaseModel):
    status: str  # saved | interested | registered | attended
