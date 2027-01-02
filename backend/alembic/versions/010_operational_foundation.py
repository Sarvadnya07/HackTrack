"""Persistent operational foundation: job_runs, analytics_events, notification_preferences, search indexes.

Revision ID: 010_operational_foundation
Revises: 009_notifications
Create Date: 2026-12-29
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "010_operational_foundation"
down_revision = "009_notifications"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "job_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("job_name", sa.String(length=100), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("attempts", sa.Integer(), server_default="1", nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("summary", postgresql.JSONB(), nullable=True),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("idempotency_key", sa.String(length=160), nullable=True),
        sa.CheckConstraint(
            "status IN ('running', 'succeeded', 'failed', 'timed_out')",
            name="ck_job_runs_status_valid",
        ),
        sa.CheckConstraint("attempts >= 1", name="ck_job_runs_attempts_positive"),
    )
    op.create_index("ix_job_runs_job_name_started", "job_runs", ["job_name", "started_at"])
    op.create_index(
        "uq_job_runs_idempotency_key",
        "job_runs",
        ["idempotency_key"],
        unique=True,
        postgresql_where=sa.text("idempotency_key IS NOT NULL"),
    )

    op.create_table(
        "analytics_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("related_event_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("events.id", ondelete="SET NULL"), nullable=True),
        sa.Column("meta", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_analytics_events_type_created", "analytics_events", ["event_type", "created_at"])
    op.create_index("ix_analytics_events_related_event", "analytics_events", ["related_event_id"])
    op.create_index("ix_analytics_events_user_created", "analytics_events", ["user_id", "created_at"])

    op.create_table(
        "notification_preferences",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, nullable=False),
        sa.Column("deadline_reminders", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("new_recommendations", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("saved_event_updates", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("email_enabled", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("telegram_enabled", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )

    op.create_index("ix_events_format", "events", ["format"])
    op.create_index("ix_events_difficulty", "events", ["difficulty"])
    op.create_index("ix_events_lifecycle_start_date", "events", ["lifecycle_status", "start_date"])


def downgrade() -> None:
    op.drop_index("ix_events_lifecycle_start_date", table_name="events")
    op.drop_index("ix_events_difficulty", table_name="events")
    op.drop_index("ix_events_format", table_name="events")
    op.drop_table("notification_preferences")
    op.drop_index("ix_analytics_events_user_created", table_name="analytics_events")
    op.drop_index("ix_analytics_events_related_event", table_name="analytics_events")
    op.drop_index("ix_analytics_events_type_created", table_name="analytics_events")
    op.drop_table("analytics_events")
    op.drop_index("uq_job_runs_idempotency_key", table_name="job_runs")
    op.drop_index("ix_job_runs_job_name_started", table_name="job_runs")
    op.drop_table("job_runs")
