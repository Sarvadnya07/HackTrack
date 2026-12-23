"""Persisted bookmark relationship between a user and an event."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class SavedEvent(Base):
    __tablename__ = "user_saved_events"
    __table_args__ = (
        UniqueConstraint("user_id", "event_id", name="uq_user_saved_events"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("events.id", ondelete="CASCADE"), nullable=False
    )
    # Existing table column. New bookmarks use "saved"; legacy statuses remain readable.
    status: Mapped[str] = mapped_column(String(50), default="saved", server_default="saved", nullable=False)
    scratchpad: Mapped[str | None] = mapped_column(Text, nullable=True)
    calendar_synced: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=text("false"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, server_default=text("now()"), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, server_default=text("now()"), nullable=False
    )

    def __repr__(self) -> str:
        return f"<SavedEvent id={self.id} user_id={self.user_id} event_id={self.event_id}>"
