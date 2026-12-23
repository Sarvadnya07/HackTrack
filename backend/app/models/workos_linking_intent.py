"""Persistent one-time WorkOS account-linking intents.

Intents are stored in PostgreSQL so they are single-use, replay-protected and
safe across multiple workers and restarts.  Only a SHA-256 hash of the raw
intent token is stored; the raw secret is returned once and never logged.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Index, String, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class WorkOSLinkingIntent(Base):
    __tablename__ = "workos_linking_intents"
    __table_args__ = (
        UniqueConstraint("token_hash", name="uq_workos_linking_intents_token_hash"),
        Index("ix_workos_linking_intents_user_id", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    workos_subject: Mapped[str | None] = mapped_column(String(255), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, server_default=text("now()"), nullable=False
    )

    def __repr__(self) -> str:
        return f"<WorkOSLinkingIntent id={self.id} user_id={self.user_id}>"
