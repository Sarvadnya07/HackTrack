"""Add optional self-service profile fields to users.

Revision ID: 005_user_profile_fields
Revises: 004_event_foundation
"""

from alembic import op
import sqlalchemy as sa

revision = "005_user_profile_fields"
down_revision = "004_event_foundation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("city", sa.String(120), nullable=True))
    op.add_column("users", sa.Column("github_url", sa.String(2048), nullable=True))
    op.add_column("users", sa.Column("linkedin_url", sa.String(2048), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "linkedin_url")
    op.drop_column("users", "github_url")
    op.drop_column("users", "city")
