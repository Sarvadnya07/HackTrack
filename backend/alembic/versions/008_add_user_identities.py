"""Add user_identities table for WorkOS identity mapping.

Revision ID: 008_add_user_identities
Revises: 007_users_email_ci_unique
Create Date: 2026-12-22

Creates:
- user_identities: maps external provider subjects (WorkOS sub) to local users
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "008_add_user_identities"
down_revision = "007_users_email_ci_unique"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_identities",
        sa.Column(
            "id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False
        ),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("provider", sa.String(50), nullable=False),
        sa.Column("provider_subject", sa.String(255), nullable=False),
        sa.Column("last_authenticated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_user_identities_user_id", "user_identities", ["user_id"]
    )
    op.create_unique_constraint(
        "uq_user_identities_provider_subject",
        "user_identities",
        ["provider", "provider_subject"],
    )
    op.create_unique_constraint(
        "uq_user_identities_provider_user",
        "user_identities",
        ["provider", "user_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_user_identities_provider_subject", "user_identities", type_="unique"
    )
    op.drop_index("ix_user_identities_user_id", table_name="user_identities")
    op.drop_table("user_identities")