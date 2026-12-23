"""Persisted opportunity records exposed through the public events API."""

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (ARRAY, CheckConstraint, Date, DateTime, Float, Integer, String, Text,
                        Index, text)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("lifecycle_status IN ('draft', 'published', 'cancelled', 'completed')", name="ck_events_status_valid"),
        CheckConstraint("end_date IS NULL OR start_date IS NULL OR end_date >= start_date", name="ck_events_date_order"),
        CheckConstraint("participants_count >= 0", name="ck_events_participants_nonnegative"),
        CheckConstraint("difficulty IS NULL OR difficulty IN ('beginner', 'intermediate', 'advanced', 'all_levels')", name="ck_events_difficulty_valid"),
        CheckConstraint("format IN ('online', 'offline', 'hybrid')", name="ck_events_format_valid"),
        Index("ix_events_start_date", "start_date"),
        Index("ix_events_registration_deadline", "registration_deadline"),
        Index("ix_events_city", "city"),
        Index("ix_events_published_at", "published_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(512), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    event_type: Mapped[str | None] = mapped_column(String(100))
    tags: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}", nullable=False)
    required_skills: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}", nullable=False)
    difficulty: Mapped[str | None] = mapped_column(String(30))
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    registration_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    timezone: Mapped[str] = mapped_column(String(64), server_default="UTC", nullable=False)
    location: Mapped[str | None] = mapped_column(String(512))
    format: Mapped[str] = mapped_column(String(20), server_default="online", nullable=False)
    venue: Mapped[str | None] = mapped_column(String(512))
    address: Mapped[str | None] = mapped_column(String(512))
    city: Mapped[str | None] = mapped_column(String(120))
    state: Mapped[str | None] = mapped_column(String(120))
    country: Mapped[str | None] = mapped_column(String(120))
    pincode: Mapped[str | None] = mapped_column(String(20))
    # Optional verified coordinates with provenance. Nullable: events without
    # verified coordinates remain valid records and stay discoverable in List view.
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_precision: Mapped[str | None] = mapped_column(String(30), nullable=True)
    location_source: Mapped[str | None] = mapped_column(String(100), nullable=True)
    location_geocoded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    prize_pool: Mapped[str | None] = mapped_column(String(100))
    organizer: Mapped[str | None] = mapped_column(String(255))
    organizer_url: Mapped[str | None] = mapped_column(Text)
    participants_count: Mapped[int] = mapped_column(Integer, server_default="0", nullable=False)
    registration_url: Mapped[str | None] = mapped_column(Text)
    source_url: Mapped[str | None] = mapped_column(Text)
    cover_image_url: Mapped[str | None] = mapped_column(Text)
    # Keep the original status column verbatim for backward compatibility; the
    # canonical lifecycle is stored separately and drives all public visibility.
    legacy_status: Mapped[str] = mapped_column("status", String(50), default="upcoming", server_default="upcoming", nullable=False)
    status: Mapped[str] = mapped_column("lifecycle_status", String(50), server_default="draft", nullable=False, index=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"), nullable=False)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    relevance_score: Mapped[float | None] = mapped_column(Float)
    embedding_id: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, server_default=text("now()"), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, server_default=text("now()"), nullable=False)

    def __repr__(self) -> str:
        return f"<Event id={self.id} title={self.title[:40]}>"
