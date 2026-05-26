"""
HackTrack Backend — Events Routes
GET  /events          — List events (paginated, filterable)
GET  /events/{id}     — Get single event detail
POST /events/{id}/save — Save/update event pipeline status for current user
"""

import uuid
from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select, func

from app.dependencies import DbDep, UserIdDep
from app.models.event import Event
from app.schemas.event import EventRead, EventList, SaveEventRequest

router = APIRouter(prefix="/events", tags=["events"])

VALID_STATUSES = {"saved", "interested", "registered", "attended"}


@router.get("", response_model=EventList)
async def list_events(
    db: DbDep,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    category: str | None = Query(None),
    status_filter: str | None = Query(None, alias="status"),
    search: str | None = Query(None),
) -> EventList:
    """
    List events with pagination and optional category/status/search filters.
    """
    query = select(Event).where(Event.status != "draft")

    if category:
        query = query.where(Event.category.ilike(f"%{category}%"))
    if status_filter:
        query = query.where(Event.status == status_filter)
    if search:
        query = query.where(Event.title.ilike(f"%{search}%"))

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    # Paginate
    offset = (page - 1) * limit
    query = query.order_by(Event.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(query)
    events = result.scalars().all()

    return EventList(
        data=[EventRead.model_validate(e) for e in events],
        total=total,
        page=page,
        limit=limit,
        has_next=(offset + limit) < total,
    )


@router.get("/{event_id}", response_model=EventRead)
async def get_event(event_id: uuid.UUID, db: DbDep) -> EventRead:
    """Get a single event by ID."""
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event {event_id} not found.",
        )

    return EventRead.model_validate(event)


@router.post("/{event_id}/save", status_code=status.HTTP_200_OK)
async def save_event(
    event_id: uuid.UUID,
    body: SaveEventRequest,
    db: DbDep,
    user_id: UserIdDep,
) -> dict:
    """
    Save an event to the user's pipeline with a given status.
    This requires an active user session (JWT).
    """
    if body.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid status. Must be one of: {VALID_STATUSES}",
        )

    # Verify event exists
    result = await db.execute(select(Event).where(Event.id == event_id))
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Event {event_id} not found.",
        )

    # TODO: Create/update UserEventSave join table record
    # For now, return success acknowledgment
    return {
        "message": f"Event saved with status '{body.status}' for user {user_id}",
        "event_id": str(event_id),
        "status": body.status,
    }
