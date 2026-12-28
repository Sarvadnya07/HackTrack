"""Authenticated persistent notifications endpoints with strict user ownership."""

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select, update

from app.core.exceptions import is_database_unavailable
from app.core.permissions import get_current_active_user
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.notification import Notification
from app.models.user import User
from app.schemas.event import EventPagination
from app.schemas.notification import (
    NotificationList,
    NotificationRead,
    NotificationUnreadCount,
)

router = APIRouter(prefix="/notifications", tags=["notifications"])

_UNAVAILABLE = "Notifications service temporarily unavailable"


def _db_unavailable(error: Exception, operation: str, method: str) -> HTTPException:
    log_dependency_failure(operation, "postgresql", error, route="/notifications", method=method)
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=_UNAVAILABLE,
        headers={"Retry-After": "5"},
    )


@router.get("", response_model=NotificationList)
async def list_notifications(
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    is_read: bool | None = None,
    notification_type: str | None = Query(None, alias="type", max_length=64),
    priority: Literal["high", "normal", "low"] | None = None,
) -> NotificationList:
    response.headers["Cache-Control"] = "no-store"
    criteria = [Notification.user_id == user.id]
    if is_read is not None:
        criteria.append(Notification.is_read == is_read)
    if notification_type and notification_type.strip():
        criteria.append(Notification.type == notification_type.strip())
    if priority is not None:
        criteria.append(Notification.priority == priority)

    try:
        total = (await db.execute(select(func.count(Notification.id)).where(*criteria))).scalar_one()
        unread_count = (
            await db.execute(
                select(func.count(Notification.id)).where(
                    Notification.user_id == user.id,
                    Notification.is_read.is_(False),
                )
            )
        ).scalar_one()
        rows = (
            await db.execute(
                select(Notification)
                .where(*criteria)
                .order_by(Notification.created_at.desc(), Notification.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        ).scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            raise _db_unavailable(error, "notifications.list", "GET") from None
        raise

    return NotificationList(
        data=[NotificationRead.model_validate(item) for item in rows],
        pagination=EventPagination(
            page=page,
            page_size=page_size,
            total=total,
            has_next=page * page_size < total,
        ),
        unread_count=unread_count,
    )


@router.get("/unread-count", response_model=NotificationUnreadCount)
async def get_unread_count(
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> NotificationUnreadCount:
    response.headers["Cache-Control"] = "no-store"
    try:
        unread_count = (
            await db.execute(
                select(func.count(Notification.id)).where(
                    Notification.user_id == user.id,
                    Notification.is_read.is_(False),
                )
            )
        ).scalar_one()
    except Exception as error:
        if is_database_unavailable(error):
            raise _db_unavailable(error, "notifications.unread_count", "GET") from None
        raise
    return NotificationUnreadCount(unread_count=unread_count)


@router.post("/{notification_id}/read", response_model=NotificationRead)
async def mark_notification_read(
    notification_id: uuid.UUID,
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> NotificationRead:
    response.headers["Cache-Control"] = "no-store"
    try:
        row = (
            await db.execute(
                select(Notification).where(
                    Notification.id == notification_id,
                    Notification.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if row is None:
            raise HTTPException(status_code=404, detail="Notification not found")
        if not row.is_read:
            row.is_read = True
            await db.commit()
            await db.refresh(row)
    except HTTPException:
        raise
    except Exception as error:
        if is_database_unavailable(error):
            await db.rollback()
            raise _db_unavailable(error, "notifications.mark_read", "POST") from None
        raise
    return NotificationRead.model_validate(row)


@router.post("/read-all", response_model=NotificationUnreadCount)
async def mark_all_notifications_read(
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> NotificationUnreadCount:
    response.headers["Cache-Control"] = "no-store"
    try:
        await db.execute(
            update(Notification)
            .where(Notification.user_id == user.id, Notification.is_read.is_(False))
            .values(is_read=True)
        )
        await db.commit()
    except Exception as error:
        if is_database_unavailable(error):
            await db.rollback()
            raise _db_unavailable(error, "notifications.read_all", "POST") from None
        raise
    return NotificationUnreadCount(unread_count=0)


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_notification(
    notification_id: uuid.UUID,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> Response:
    try:
        row = (
            await db.execute(
                select(Notification).where(
                    Notification.id == notification_id,
                    Notification.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if row is None:
            raise HTTPException(status_code=404, detail="Notification not found")
        await db.delete(row)
        await db.commit()
    except HTTPException:
        raise
    except Exception as error:
        if is_database_unavailable(error):
            await db.rollback()
            raise _db_unavailable(error, "notifications.delete", "DELETE") from None
        raise
    return Response(status_code=status.HTTP_204_NO_CONTENT, headers={"Cache-Control": "no-store"})
