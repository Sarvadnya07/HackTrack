"""Administrator-only API endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select

from app.core.exceptions import auth_unavailable, is_database_unavailable
from app.core.permissions import PERMISSION_ADMIN_USERS_READ, require_permission
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.user import User
from app.schemas.user import AdminUserList, AdminUserRead

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users", response_model=AdminUserList)
async def list_users(
    db: DbDep,
    _admin: User = Depends(require_permission(PERMISSION_ADMIN_USERS_READ)),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
) -> AdminUserList:
    offset = (page - 1) * limit
    try:
        total = (await db.execute(select(func.count()).select_from(User))).scalar_one()
        result = await db.execute(
            select(User).order_by(User.created_at.desc(), User.id).offset(offset).limit(limit)
        )
        users = result.scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            if hasattr(db, "rollback"):
                try:
                    await db.rollback()
                except Exception:  # noqa: BLE001 - preserve original dependency failure
                    pass
            log_dependency_failure("admin.users.list", "postgresql", error, route="/admin/users", method="GET")
            raise auth_unavailable() from None
        raise
    return AdminUserList(
        data=[AdminUserRead.model_validate(user) for user in users],
        total=total,
        page=page,
        limit=limit,
        has_next=(offset + limit) < total,
    )
