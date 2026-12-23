"""Controlled operator commands. Administrator provisioning is never exposed over HTTP."""

from __future__ import annotations

import argparse
import asyncio
import getpass
import sys

from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError

from app.core.permissions import ROLE_ADMIN, ROLE_SUPER_ADMIN, VALID_ROLES
from app.database.session import AsyncSessionLocal
from app.models.admin_audit import AdminAuditLog
from app.models.user import User


async def bootstrap_admin(email: str, confirm_email: str, role: str = ROLE_ADMIN) -> int:
    normalized = email.strip().lower()
    if not normalized or normalized != confirm_email.strip().lower():
        print("Confirmation does not match the target email.", file=sys.stderr)
        return 2
    if role not in {ROLE_ADMIN, ROLE_SUPER_ADMIN}:
        print("Bootstrap role must be admin or super_admin.", file=sys.stderr)
        return 2

    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(User).where(func.lower(User.email) == normalized).limit(1))
            user = result.scalar_one_or_none()
            if user is None:
                print("Target account does not exist.", file=sys.stderr)
                return 3
            if user.role == role:
                print("Account already has the requested role. No change recorded.")
                return 0
            if user.role not in VALID_ROLES:
                print("Target account has an unrecognized role. Repair it before bootstrapping.", file=sys.stderr)
                return 4
            previous_role = user.role
            user.role = role
            operator = getpass.getuser() or "unknown"
            db.add(
                AdminAuditLog(
                    actor_id=None,
                    actor_label=f"cli:{operator}"[:255],
                    action="admin.bootstrap.role_assigned",
                    target_type="user",
                    target_id=user.id,
                )
            )
            await db.commit()
            print(f"Role updated: {previous_role} -> {role}. Audit record written.")
            return 0
        except SQLAlchemyError:
            await db.rollback()
            print("Database operation failed. No role change was committed.", file=sys.stderr)
            return 5


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    subparsers = parser.add_subparsers(dest="command", required=True)
    bootstrap = subparsers.add_parser("bootstrap-admin", help="Promote an existing account with explicit confirmation")
    bootstrap.add_argument("email")
    bootstrap.add_argument("--confirm-email", required=True, help="Repeat the target email to confirm the role change")
    bootstrap.add_argument("--role", choices=[ROLE_ADMIN, ROLE_SUPER_ADMIN], default=ROLE_ADMIN)
    args = parser.parse_args(argv)
    if args.command == "bootstrap-admin":
        return asyncio.run(bootstrap_admin(args.email, args.confirm_email, args.role))
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
