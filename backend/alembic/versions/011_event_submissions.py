"""Add community event submissions table for moderated opportunity intake.

Revision ID: 011_event_submissions
Revises: 010_operational_foundation
Create Date: 2026-12-29
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "011_event_submissions"
down_revision = "010_operational_foundation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "event_submissions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("submitted_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=512), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("organizer", sa.String(length=255), nullable=True),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("event_type", sa.String(length=100), nullable=True),
        sa.Column("format", sa.String(length=20), server_default="online", nullable=False),
        sa.Column("city", sa.String(length=120), nullable=True),
        sa.Column("venue", sa.String(length=512), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("registration_deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("registration_url", sa.Text(), nullable=True),
        sa.Column("source_url", sa.Text(), nullable=True),
        sa.Column("prize_pool", sa.String(length=100), nullable=True),
        sa.Column("eligibility", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=32), server_default="pending", nullable=False),
        sa.Column("moderation_note", sa.Text(), nullable=True),
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("published_event_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("events.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected', 'changes_requested')",
            name="ck_event_submissions_status_valid",
        ),
        sa.CheckConstraint(
            "format IN ('online', 'offline', 'hybrid')",
            name="ck_event_submissions_format_valid",
        ),
        sa.CheckConstraint(
            "end_date IS NULL OR start_date IS NULL OR end_date >= start_date",
            name="ck_event_submissions_date_order",
        ),
    )
    op.create_index("ix_event_submissions_status_created", "event_submissions", ["status", "created_at"])
    op.create_index("ix_event_submissions_submitted_by_created", "event_submissions", ["submitted_by", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_event_submissions_submitted_by_created", table_name="event_submissions")
    op.drop_index("ix_event_submissions_status_created", table_name="event_submissions")
    op.drop_table("event_submissions")
