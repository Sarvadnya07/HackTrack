"""Deny-by-default role and permission dependencies for protected API routes."""

from collections.abc import Callable
from uuid import UUID

from fastapi import Depends, HTTPException, status
from sqlalchemy import select

from app.core.exceptions import auth_unavailable, is_database_unavailable
from app.dependencies import DbDep, UserIdDep
from app.logging_config import log_dependency_failure
from app.models.user import User

ROLE_USER = "user"
ROLE_ADMIN = "admin"
ROLE_SUPER_ADMIN = "super_admin"
VALID_ROLES = frozenset({ROLE_USER, ROLE_ADMIN, ROLE_SUPER_ADMIN})
PERMISSION_ADMIN_USERS_READ = "admin:users:read"

ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    ROLE_USER: frozenset(),
    ROLE_ADMIN: frozenset({PERMISSION_ADMIN_USERS_READ}),
    ROLE_SUPER_ADMIN: frozenset({PERMISSION_ADMIN_USERS_READ}),
}


def has_permission(role: str | None, permission: str) -> bool:
    if role not in VALID_ROLES or permission not in set().union(*ROLE_PERMISSIONS.values()):
        return False
    return permission in ROLE_PERMISSIONS.get(role, frozenset())


async def get_current_active_user(user_id: UserIdDep, db: DbDep) -> User:
    try:
        user_uuid = UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required") from None
    try:
        result = await db.execute(select(User).where(User.id == user_uuid))
        user = result.scalar_one_or_none()
    except Exception as error:
        if is_database_unavailable(error):
            if hasattr(db, "rollback"):
                try:
                    await db.rollback()
                except Exception:  # noqa: BLE001 - preserve original dependency failure
                    pass
            log_dependency_failure("auth.active_user_lookup", "postgresql", error)
            raise auth_unavailable() from None
        raise
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    if user.role not in VALID_ROLES:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    return user


def require_roles(*allowed_roles: str) -> Callable:
    if not allowed_roles:
        raise ValueError("At least one role must be specified")
    if any(role not in VALID_ROLES for role in allowed_roles):
        raise ValueError("Allowed roles must be recognized roles")

    async def role_dependency(user: User = Depends(get_current_active_user)) -> User:
        if user.role not in allowed_roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user

    return role_dependency


def require_permission(permission: str) -> Callable:
    known_permissions = set().union(*ROLE_PERMISSIONS.values())
    if permission not in known_permissions:
        raise ValueError("Unknown permission")

    async def permission_dependency(user: User = Depends(get_current_active_user)) -> User:
        if not has_permission(user.role, permission):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user

    return permission_dependency


require_admin = require_permission(PERMISSION_ADMIN_USERS_READ)
