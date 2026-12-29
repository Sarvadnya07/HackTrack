"""Self-service profile and saved-event endpoints for the authenticated account."""

import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.core.permissions import get_current_active_user
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.user import User
from app.repositories.saved_event_repository import SavedEventRepository
from app.schemas.event import EventPagination
from app.schemas.saved_event import SavedEventList, SavedEventRead, SavedEventUpdate
from app.schemas.user import UserRead, UserUpdate
from app.services.profile_service import apply_profile_updates
from app.services.saved_events.saved_event_service import (
    SavedEventNotFoundError,
    SavedEventNotSaveableError,
    SavedEventService,
    SavedEventStorageError,
)

router = APIRouter(prefix="/users", tags=["users"])

SAVED_EVENTS_UNAVAILABLE = "Saved events service temporarily unavailable"


def _saved_event_storage_http_error(error: SavedEventStorageError, operation: str, method: str) -> HTTPException:
    log_dependency_failure(
        operation,
        "postgresql",
        error.__cause__ or error,
        route="/users/me/saved-events",
        method=method,
    )
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=SAVED_EVENTS_UNAVAILABLE,
        headers={"Retry-After": "5"},
    )


def _saved_event_not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")


def _saved_event_not_saveable() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Only published events can be saved",
    )


@router.get("/me", response_model=UserRead)
async def get_my_profile(
    response: Response,
    user: User = Depends(get_current_active_user),
) -> UserRead:
    response.headers["Cache-Control"] = "no-store"
    return UserRead.model_validate(user)


@router.patch("/me", response_model=UserRead)
async def update_my_profile(
    body: UserUpdate,
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> UserRead:
    response.headers["Cache-Control"] = "no-store"
    updates = body.model_dump(exclude_unset=True)
    if apply_profile_updates(user, updates):
        try:
            await db.commit()
            await db.refresh(user)
        except Exception as error:  # noqa: BLE001 - dependency boundary
            try:
                await db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            log_dependency_failure(
                "users.profile.update", "postgresql", error, route="/users/me", method="PATCH"
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Profile service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
    return UserRead.model_validate(user)


@router.get("/me/saved-events", response_model=SavedEventList)
async def list_my_saved_events(
    response: Response,
    db: DbDep,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=200),
    category: str | None = Query(None, max_length=100),
    event_type: str | None = Query(None, max_length=100),
    start_from: date | None = None,
    start_to: date | None = None,
    city: str | None = Query(None, max_length=120),
    difficulty: Literal["beginner", "intermediate", "advanced", "all_levels"] | None = None,
    user: User = Depends(get_current_active_user),
) -> SavedEventList:
    response.headers["Cache-Control"] = "no-store"
    if start_from and start_to and start_to < start_from:
        raise HTTPException(status_code=422, detail="start_to must be on or after start_from")

    service = SavedEventService(SavedEventRepository(db))
    try:
        items, total = await service.list_saved(
            user.id,
            page=page,
            page_size=page_size,
            search=search,
            category=category,
            event_type=event_type,
            start_from=start_from,
            start_to=start_to,
            city=city,
            difficulty=difficulty,
        )
    except SavedEventStorageError as error:
        raise _saved_event_storage_http_error(error, "users.saved_events.list", "GET") from None
    return SavedEventList(
        data=items,
        pagination=EventPagination(
            page=page,
            page_size=page_size,
            total=total,
            has_next=page * page_size < total,
        ),
    )


@router.post("/me/saved-events/{event_id}", response_model=SavedEventRead, status_code=status.HTTP_201_CREATED)
async def save_my_saved_event(
    event_id: uuid.UUID,
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> SavedEventRead:
    response.headers["Cache-Control"] = "no-store"
    service = SavedEventService(SavedEventRepository(db))
    try:
        payload, created = await service.save_event(user.id, event_id)
    except SavedEventNotFoundError:
        raise _saved_event_not_found() from None
    except SavedEventNotSaveableError:
        raise _saved_event_not_saveable() from None
    except SavedEventStorageError as error:
        raise _saved_event_storage_http_error(error, "users.saved_events.save", "POST") from None
    response.status_code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    return payload


@router.patch("/me/saved-events/{event_id}", response_model=SavedEventRead)
async def update_my_saved_event_status(
    event_id: uuid.UUID,
    body: SavedEventUpdate,
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> SavedEventRead:
    response.headers["Cache-Control"] = "no-store"
    service = SavedEventService(SavedEventRepository(db))
    try:
        return await service.update_status(user.id, event_id, status=body.saved_status)
    except SavedEventNotFoundError:
        raise _saved_event_not_found() from None
    except SavedEventStorageError as error:
        raise _saved_event_storage_http_error(error, "users.saved_events.update_status", "PATCH") from None


@router.delete("/me/saved-events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_my_saved_event(
    event_id: uuid.UUID,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> Response:
    service = SavedEventService(SavedEventRepository(db))
    try:
        await service.remove_event(user.id, event_id)
    except SavedEventStorageError as error:
        raise _saved_event_storage_http_error(error, "users.saved_events.remove", "DELETE") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT, headers={"Cache-Control": "no-store"})
