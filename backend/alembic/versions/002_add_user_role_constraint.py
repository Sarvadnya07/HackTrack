"""Add a valid-role check constraint without changing existing users.

Revision ID: 002_role_constraint
Revises: 001
"""

from alembic import op
import sqlalchemy as sa

revision = "002_role_constraint"
down_revision = "001"
branch_labels = None
depends_on = None

VALID_ROLES = ("user", "admin", "super_admin")


def upgrade() -> None:
    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT role, COUNT(*) AS count FROM users GROUP BY role")).fetchall()
    unknown = [(str(row.role), int(row.count)) for row in rows if row.role not in VALID_ROLES]
    if unknown:
        details = ", ".join(f"{role!r}={count}" for role, count in sorted(unknown))
        raise RuntimeError(
            "Cannot add valid-role constraint: unknown legacy role values exist "
            f"({details}). Review and repair these rows manually; no values were changed."
        )
    op.create_check_constraint(
        "ck_users_role_valid",
        "users",
        "role IN ('user', 'admin', 'super_admin')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_users_role_valid", "users", type_="check")
