"""Add optional verified coordinates and provenance to events.

Revision ID: 006_event_coordinates
Revises: 005_user_profile_fields
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "006_event_coordinates"
down_revision = "005_user_profile_fields"
branch_labels = None
depends_on = None

# Precision categories supported by the coordinate model.
LOCATION_PRECISION_VALUES = ("venue", "address", "locality", "city_approximate")


def upgrade() -> None:
    bind = op.get_bind()

    additions = [
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("location_precision", sa.String(30), nullable=True),
        sa.Column("location_source", sa.String(100), nullable=True),
        sa.Column("location_geocoded_at", sa.DateTime(timezone=True), nullable=True),
    ]
    for column in additions:
        op.add_column("events", column)

    # Validate coordinate data before adding constraints so invalid values are
    # rejected rather than silently accepted or modified.
    bad_latitude = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE latitude IS NOT NULL "
        "AND (latitude < -90 OR latitude > 90)"
    )).scalar_one()
    bad_longitude = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE longitude IS NOT NULL "
        "AND (longitude < -180 OR longitude > 180)"
    )).scalar_one()
    partial_pair = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE (latitude IS NULL) <> (longitude IS NULL)"
    )).scalar_one()
    missing_precision = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE (latitude IS NOT NULL AND longitude IS NOT NULL) "
        "AND location_precision IS NULL"
    )).scalar_one()
    missing_source = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE (latitude IS NOT NULL AND longitude IS NOT NULL) "
        "AND location_source IS NULL"
    )).scalar_one()
    bad_precision = bind.execute(sa.text(
        "SELECT count(*) FROM events WHERE location_precision IS NOT NULL "
        "AND location_precision NOT IN ('venue', 'address', 'locality', 'city_approximate')"
    )).scalar_one()

    total_bad = (
        bad_latitude + bad_longitude + partial_pair + missing_precision
        + missing_source + bad_precision
    )
    if total_bad:
        raise RuntimeError(
            f"Cannot migrate events: {total_bad} row(s) already have invalid "
            "or incomplete coordinate data; repair manually before adding constraints."
        )

    op.create_check_constraint(
        "ck_events_latitude_range", "events",
        "latitude IS NULL OR (latitude >= -90 AND latitude <= 90)",
    )
    op.create_check_constraint(
        "ck_events_longitude_range", "events",
        "longitude IS NULL OR (longitude >= -180 AND longitude <= 180)",
    )
    op.create_check_constraint(
        "ck_events_coordinate_pair", "events",
        "(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL)",
    )
    op.create_check_constraint(
        "ck_events_precision_when_coordinates", "events",
        "(latitude IS NULL AND longitude IS NULL) OR location_precision IS NOT NULL",
    )
    op.create_check_constraint(
        "ck_events_source_when_coordinates", "events",
        "(latitude IS NULL AND longitude IS NULL) OR location_source IS NOT NULL",
    )
    op.create_check_constraint(
        "ck_events_precision_valid", "events",
        "location_precision IS NULL OR location_precision IN ('venue', 'address', 'locality', 'city_approximate')",
    )

    op.create_index("ix_events_latitude_longitude", "events", ["latitude", "longitude"])


def downgrade() -> None:
    op.drop_index("ix_events_latitude_longitude", table_name="events")
    op.drop_constraint("ck_events_precision_valid", "events", type_="check")
    op.drop_constraint("ck_events_source_when_coordinates", "events", type_="check")
    op.drop_constraint("ck_events_precision_when_coordinates", "events", type_="check")
    op.drop_constraint("ck_events_coordinate_pair", "events", type_="check")
    op.drop_constraint("ck_events_longitude_range", "events", type_="check")
    op.drop_constraint("ck_events_latitude_range", "events", type_="check")
    for column in (
        "location_geocoded_at", "location_source", "location_precision",
        "longitude", "latitude",
    ):
        op.drop_column("events", column)
