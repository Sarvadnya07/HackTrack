"""PostgreSQL-backed event search endpoint with safe wildcard escaping."""

from datetime import date, datetime
from typing import Literal

from app.core.exceptions import is_database_unavailable
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.event import Event
from app.repositories.event_repository import PUBLIC_EVENT_STATUSES
from app.schemas.event import EventPagination, EventRead
from app.schemas.search import SearchResponse
from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import any_, case, func, or_, select

router = APIRouter(prefix="/search", tags=["search"])

_SORTS = {
    "start_date": Event.start_date,
    "created_at": Event.created_at,
    "published_at": Event.published_at,
    "registration_deadline": Event.registration_deadline,
    "title": Event.title,
}


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _build_relevance_score(cleaned_q: str):
    """Build a parameterized SQLAlchemy relevance score expression for a query."""
    pattern = f"%{_escape_like(cleaned_q)}%"
    return case(
        (func.lower(Event.title) == cleaned_q.lower(), 100),
        (Event.title.ilike(pattern, escape="\\"), 60),
        (
            or_(
                Event.organizer.ilike(pattern, escape="\\"),
                Event.city.ilike(pattern, escape="\\"),
                Event.venue.ilike(pattern, escape="\\"),
            ),
            35,
        ),
        (Event.description.ilike(pattern, escape="\\"), 15),
        else_=0,
    )


@router.get("", response_model=SearchResponse)
async def search_events(
    db: DbDep,
    q: str | None = Query(None, max_length=200, description="Keyword search across title, description, organizer, venue"),
    category: str | None = Query(None, max_length=100),
    event_type: str | None = Query(None, max_length=100),
    tag: str | None = Query(None, max_length=80),
    city: str | None = Query(None, max_length=120),
    organizer: str | None = Query(None, max_length=200),
    event_format: Literal["online", "offline", "hybrid"] | None = Query(None, alias="format"),
    difficulty: Literal["beginner", "intermediate", "advanced", "all_levels"] | None = None,
    start_from: date | None = None,
    start_to: date | None = None,
    deadline_before: datetime | None = None,
    has_prize: bool | None = None,
    sort_by: Literal[
        "relevance",
        "start_date",
        "created_at",
        "published_at",
        "registration_deadline",
        "title",
    ] = "start_date",
    sort_order: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> SearchResponse:
    """Search public opportunities in PostgreSQL (ready for future Elasticsearch swap)."""
    if start_from and start_to and start_to < start_from:
        raise HTTPException(status_code=422, detail="start_to must be on or after start_from")

    criteria = [Event.status.in_(PUBLIC_EVENT_STATUSES)]
    cleaned_q = q.strip() if q and q.strip() else None
    if cleaned_q:
        pattern = f"%{_escape_like(cleaned_q)}%"
        criteria.append(
            or_(
                Event.title.ilike(pattern, escape="\\"),
                Event.description.ilike(pattern, escape="\\"),
                Event.organizer.ilike(pattern, escape="\\"),
                Event.venue.ilike(pattern, escape="\\"),
                Event.city.ilike(pattern, escape="\\"),
            )
        )
    if category and category.strip():
        criteria.append(Event.category.ilike(category.strip()))
    if event_type and event_type.strip():
        criteria.append(Event.event_type.ilike(event_type.strip()))
    if tag and tag.strip():
        criteria.append(tag.strip() == any_(Event.tags))
    if city and city.strip():
        criteria.append(Event.city.ilike(city.strip()))
    if organizer and organizer.strip():
        criteria.append(Event.organizer.ilike(f"%{_escape_like(organizer.strip())}%", escape="\\"))
    if event_format:
        criteria.append(Event.format == event_format)
    if difficulty:
        criteria.append(Event.difficulty == difficulty)
    if start_from:
        criteria.append(Event.start_date >= start_from)
    if start_to:
        criteria.append(Event.start_date <= start_to)
    if deadline_before:
        criteria.append(Event.registration_deadline <= deadline_before)
    if has_prize is True:
        criteria.append(Event.prize_pool.is_not(None))
        criteria.append(Event.prize_pool != "")

    try:
        total = (await db.execute(select(func.count(Event.id)).where(*criteria))).scalar_one()
        if sort_by == "relevance" and cleaned_q:
            relevance_score = _build_relevance_score(cleaned_q)
            order_by_clauses = (
                relevance_score.desc(),
                Event.start_date.asc().nullslast(),
                Event.id.asc(),
            )
        else:
            fallback_sort = "start_date" if sort_by == "relevance" else sort_by
            column = _SORTS[fallback_sort]
            ordering = column.desc().nullslast() if sort_order == "desc" else column.asc().nullslast()
            order_by_clauses = (ordering, Event.id.asc())
        rows = (
            await db.execute(
                select(Event)
                .where(*criteria)
                .order_by(*order_by_clauses)
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        ).scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("search.events", "postgresql", error, route="/search", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Search service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise

    return SearchResponse(
        data=[EventRead.model_validate(item) for item in rows],
        pagination=EventPagination(
            page=page,
            page_size=page_size,
            total=total,
            has_next=page * page_size < total,
        ),
        query=cleaned_q,
        engine="postgresql",
    )
