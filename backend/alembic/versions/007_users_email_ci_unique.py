"""Add case-insensitive unique index on users.email with duplicate preflight."""

import logging

from alembic import op
import sqlalchemy as sa

revision = "007_users_email_ci_unique"
down_revision = "006_event_coordinates"
branch_labels = None
depends_on = None

logger = logging.getLogger("alembic.runtime.migration")


def upgrade() -> None:
    bind = op.get_bind()
    dup_count = bind.execute(
        sa.text(
            "SELECT count(*) FROM ("
            "SELECT lower(email) FROM users GROUP BY lower(email) HAVING count(*) > 1"
            ") AS duplicates"
        )
    ).scalar_one()
    if dup_count > 0:
        raise RuntimeError(
            f"users.email case-insensitive duplicates: {dup_count} groups; "
            "manual remediation required; no changes made"
        )

    non_normalized_count = bind.execute(
        sa.text("SELECT count(*) FROM users WHERE email <> lower(btrim(email))")
    ).scalar_one()
    if non_normalized_count > 0:
        logger.warning(
            "users.email contains %d non-normalized email row(s); rows were preserved unchanged.",
            non_normalized_count,
        )

    op.execute(sa.text("CREATE UNIQUE INDEX uq_users_email_lower ON users (lower(email))"))


def downgrade() -> None:
    op.execute(sa.text("DROP INDEX IF EXISTS uq_users_email_lower"))
