"""Public event discovery endpoints and legacy authenticated save endpoint."""

import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.core.exceptions import is_database_unavailable
from app.core.permissions import get_current_active_user
from app.dependencies import DbDep
from app.config import settings
from app.logging_config import log_dependency_failure
from app.models.user import User
from app.repositories.event_repository import EventRepository
from app.repositories.saved_event_repository import SavedEventRepository
from app.schemas.event import (
    EventList,
    EventPagination,
    EventRead,
    MapEventItem,
    MapMeta,
    MapResponse,
    SaveEventRequest,
)
from app.schemas.saved_event import SavedEventRead
from app.services.calendar import build_event_ics, ics_filename_for_event
from app.services.events.event_service import EventService
from app.services.saved_events.saved_event_service import (
    SavedEventNotFoundError,
    SavedEventNotSaveableError,
    SavedEventService,
    SavedEventStorageError,
)

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=EventList)
async def list_events(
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
    sort_by: Literal["start_date", "created_at", "published_at", "registration_deadline", "title"] = "start_date",
    sort_order: Literal["asc", "desc"] = "asc",
) -> EventList:
    if start_from and start_to and start_to < start_from:
        raise HTTPException(status_code=422, detail="start_to must be on or after start_from")
    service = EventService(EventRepository(db))
    try:
        events, total = await service.list_public(
            page=page, page_size=page_size, search=search, category=category,
            event_type=event_type, start_from=start_from, start_to=start_to,
            city=city, difficulty=difficulty, sort_by=sort_by, sort_order=sort_order,
        )
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("events.list", "postgresql", error, route="/events", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Events service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise
    return EventList(data=[EventRead.model_validate(item) for item in events], pagination=EventPagination(
        page=page, page_size=page_size, total=total, has_next=page * page_size < total,
    ))


@router.get("/map", response_model=MapResponse)
async def list_map_events(
    db: DbDep,
    west: float | None = Query(None, description="Western longitude bound"),
    south: float | None = Query(None, description="Southern latitude bound"),
    east: float | None = Query(None, description="Eastern longitude bound"),
    north: float | None = Query(None, description="Northern latitude bound"),
    search: str | None = Query(None, max_length=200),
    category: str | None = Query(None, max_length=100),
    event_type: str | None = Query(None, max_length=100),
    start_from: date | None = None,
    start_to: date | None = None,
    city: str | None = Query(None, max_length=120),
    difficulty: Literal["beginner", "intermediate", "advanced", "all_levels"] | None = None,
    limit: int = Query(settings.MAP_RESULT_CAP, ge=1, le=500),
) -> MapResponse:
    """Map-optimized event listing.

    Supports an optional geographic bounding box (west/south/east/north must be
    supplied together) plus the same public filters as Discover. Returns only
    events with verified coordinates, plus the total eligible count and the
    count of eligible events without verified coordinates.
    """
    if start_from and start_to and start_to < start_from:
        raise HTTPException(status_code=422, detail="start_to must be on or after start_from")

    # Validate coordinate ranges.
    for name, value in (("west", west), ("south", south), ("east", east), ("north", north)):
        if value is not None:
            if name in ("west", "east") and not -180 <= value <= 180:
                raise HTTPException(status_code=422, detail=f"{name} must be between -180 and 180")
            if name in ("south", "north") and not -90 <= value <= 90:
                raise HTTPException(status_code=422, detail=f"{name} must be between -90 and 90")

    repository = EventRepository(db)
    try:
        events, total, unmapped_count, truncated = await repository.list_map(
            west=west, south=south, east=east, north=north,
            search=search, category=category, event_type=event_type,
            start_from=start_from, start_to=start_to, city=city,
            difficulty=difficulty, limit=limit,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("events.map", "postgresql", error, route="/events/map", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Events service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise

    return MapResponse(
        data=[
            MapEventItem(
                event=EventRead.model_validate(event),
                latitude=event.latitude,
                longitude=event.longitude,
                location_precision=event.location_precision,
                location_source=event.location_source,
            )
            for event in events
        ],
        meta=MapMeta(
            total=total,
            unmapped_count=unmapped_count,
            truncated=truncated,
        ),
    )


@router.get("/{event_id}", response_model=EventRead)
async def get_event(event_id: uuid.UUID, db: DbDep) -> EventRead:
    try:
        event = await EventService(EventRepository(db)).get_public(event_id)
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("events.get", "postgresql", error, route="/events/{event_id}", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Events service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return EventRead.model_validate(event)


@router.get("/{event_id}/calendar.ics")
async def download_event_calendar(event_id: uuid.UUID, db: DbDep) -> Response:
    """Download an RFC 5545 .ics calendar invite for a published public event."""
    try:
        event = await EventService(EventRepository(db)).get_public(event_id)
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("events.calendar", "postgresql", error, route="/events/{event_id}/calendar.ics", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Events service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    ics_payload = build_event_ics(event)
    filename = ics_filename_for_event(event.title, str(event.id))
    return Response(
        content=ics_payload,
        media_type="text/calendar; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "public, max-age=300",
        },
    )


@router.post("/{event_id}/save", response_model=SavedEventRead, status_code=status.HTTP_200_OK, deprecated=True)
async def save_event(
    event_id: uuid.UUID,
    body: SaveEventRequest,
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> SavedEventRead:
    """Compatibility wrapper over the persistent saved-events service."""
    response.headers["Cache-Control"] = "no-store"
    service = SavedEventService(SavedEventRepository(db))
    try:
        payload, _created = await service.save_event(user.id, event_id, status=body.status)
    except SavedEventNotFoundError:
        raise HTTPException(status_code=404, detail="Event not found") from None
    except SavedEventNotSaveableError:
        raise HTTPException(status_code=409, detail="Only published events can be saved") from None
    except SavedEventStorageError as error:
        log_dependency_failure(
            "events.save.legacy",
            "postgresql",
            error.__cause__ or error,
            route="/events/{event_id}/save",
            method="POST",
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Saved events service temporarily unavailable",
            headers={"Retry-After": "5"},
        ) from None
    return payload
