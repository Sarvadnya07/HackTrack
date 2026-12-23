"""Add structured event discovery fields and enforce event lifecycle values.

Revision ID: 004_event_foundation
Revises: 003_admin_audit
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "004_event_foundation"
down_revision = "003_admin_audit"
branch_labels = None
depends_on = None

def upgrade() -> None:
    bind = op.get_bind()
    bad_dates = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE start_date IS NOT NULL AND end_date IS NOT NULL AND end_date < start_date"
    )).scalar_one()
    if bad_dates:
        raise RuntimeError(f"Cannot migrate events: {bad_dates} rows have end_date before start_date; repair manually.")
    additions = [
        sa.Column("lifecycle_status", sa.String(50), server_default="draft", nullable=False),
        sa.Column("event_type", sa.String(100)),
        sa.Column("required_skills", postgresql.ARRAY(sa.String()), server_default="{}", nullable=False),
        sa.Column("difficulty", sa.String(30)),
        sa.Column("timezone", sa.String(64), server_default="UTC", nullable=False),
        sa.Column("format", sa.String(20), server_default="online", nullable=False),
        sa.Column("venue", sa.String(512)), sa.Column("address", sa.String(512)),
        sa.Column("city", sa.String(120)), sa.Column("state", sa.String(120)),
        sa.Column("country", sa.String(120)), sa.Column("pincode", sa.String(20)),
        sa.Column("organizer_url", sa.Text), sa.Column("published_at", sa.DateTime(timezone=True)),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("last_verified_at", sa.DateTime(timezone=True)),
    ]
    for column in additions:
        op.add_column("events", column)
    op.execute("UPDATE events SET format = CASE WHEN is_virtual THEN 'online' ELSE 'offline' END")
    op.execute("""
        UPDATE events SET lifecycle_status = CASE
            WHEN status = 'draft' THEN 'draft'
            WHEN status IN ('upcoming', 'open', 'closed', 'published') THEN 'published'
            WHEN status = 'cancelled' THEN 'cancelled'
            WHEN status = 'completed' THEN 'completed'
            ELSE 'draft'
        END
    """)
    op.execute("UPDATE events SET published_at = created_at WHERE lifecycle_status = 'published'")
    op.create_check_constraint("ck_events_status_valid", "events", "lifecycle_status IN ('draft', 'published', 'cancelled', 'completed')")
    op.create_check_constraint("ck_events_date_order", "events", "end_date IS NULL OR start_date IS NULL OR end_date >= start_date")
    op.create_check_constraint("ck_events_participants_nonnegative", "events", "participants_count >= 0")
    op.create_check_constraint("ck_events_difficulty_valid", "events", "difficulty IS NULL OR difficulty IN ('beginner', 'intermediate', 'advanced', 'all_levels')")
    op.create_check_constraint("ck_events_format_valid", "events", "format IN ('online', 'offline', 'hybrid')")
    op.create_index("ix_events_lifecycle_status", "events", ["lifecycle_status"])
    for name, column in (("ix_events_start_date", "start_date"), ("ix_events_registration_deadline", "registration_deadline"), ("ix_events_city", "city"), ("ix_events_published_at", "published_at")):
        op.create_index(name, "events", [column])


def downgrade() -> None:
    op.drop_index("ix_events_lifecycle_status", table_name="events")
    op.drop_index("ix_events_published_at", table_name="events")
    op.drop_index("ix_events_city", table_name="events")
    op.drop_index("ix_events_registration_deadline", table_name="events")
    op.drop_index("ix_events_start_date", table_name="events")
    op.drop_constraint("ck_events_format_valid", "events", type_="check")
    op.drop_constraint("ck_events_difficulty_valid", "events", type_="check")
    op.drop_constraint("ck_events_participants_nonnegative", "events", type_="check")
    op.drop_constraint("ck_events_date_order", "events", type_="check")
    op.drop_constraint("ck_events_status_valid", "events", type_="check")
    for column in ("last_verified_at", "first_seen_at", "published_at", "organizer_url", "pincode", "country", "state", "city", "address", "venue", "format", "timezone", "difficulty", "required_skills", "event_type", "lifecycle_status"):
        op.drop_column("events", column)
