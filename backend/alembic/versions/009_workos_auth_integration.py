"""Add passwordless account support and persistent WorkOS linking intents.

Revision ID: 009_workos_auth_integration
Revises: 008_add_user_identities
Create Date: 2026-12-23

Changes:
- users.hashed_password becomes nullable for WorkOS-only accounts.
- workos_linking_intents stores hashed, single-use, short-lived link intents.
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "009_workos_auth_integration"
down_revision = "008_add_user_identities"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        "users",
        "hashed_password",
        existing_type=sa.String(255),
        nullable=True,
    )
    op.create_table(
        "workos_linking_intents",
        sa.Column(
            "id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False
        ),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("workos_subject", sa.String(255), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_workos_linking_intents_user_id",
        "workos_linking_intents",
        ["user_id"],
    )
    op.create_unique_constraint(
        "uq_workos_linking_intents_token_hash",
        "workos_linking_intents",
        ["token_hash"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_workos_linking_intents_token_hash",
        "workos_linking_intents",
        type_="unique",
    )
    op.drop_index(
        "ix_workos_linking_intents_user_id",
        table_name="workos_linking_intents",
    )
    op.drop_table("workos_linking_intents")
    # Restore NOT NULL for legacy accounts; passwordless accounts get an
    # unusable marker so downgrade never creates a known default password.
    op.execute(sa.text("UPDATE users SET hashed_password = '!' WHERE hashed_password IS NULL"))
    op.alter_column(
        "users",
        "hashed_password",
        existing_type=sa.String(255),
        nullable=False,
    )
