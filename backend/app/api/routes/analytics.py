"""Real PostgreSQL-backed analytics and privacy-conscious activity tracking."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from app.core.exceptions import is_database_unavailable
from app.core.permissions import require_admin
from app.dependencies import DbDep, OptionalUserIdDep
from app.logging_config import log_dependency_failure
from app.models.analytics import AnalyticsEvent
from app.models.event import Event
from app.models.job_run import JobRun
from app.models.user import User

router = APIRouter(prefix="/analytics", tags=["analytics"])

ActivityType = Literal[
    "event_view",
    "search",
    "bookmark_add",
    "bookmark_remove",
    "recommendation_click",
    "notification_read",
    "ai_chat",
]


class ActivityEventIn(BaseModel):
    event_type: ActivityType
    related_event_id: uuid.UUID | None = None
    meta: dict[str, str | int | bool | None] = Field(default_factory=dict)


class CountBucket(BaseModel):
    label: str
    count: int


class AnalyticsOverview(BaseModel):
    total_events: int
    published_events: int
    upcoming_deadlines_7d: int
    events_by_category: list[CountBucket]
    events_by_city: list[CountBucket]
    events_by_format: list[CountBucket]
    computed_at: datetime


class JobRunSummary(BaseModel):
    id: uuid.UUID
    job_name: str
    status: str
    attempts: int
    started_at: datetime
    finished_at: datetime | None
    duration_ms: int | None
    summary: dict | None
    error: str | None = None


class AnalyticsOpsResponse(BaseModel):
    recent_job_runs: list[JobRunSummary]
    activity_counts_7d: list[CountBucket]
    computed_at: datetime


_ALLOWED_META_KEYS = {"category", "city", "format", "mode", "query_length", "result_count", "source"}


@router.get("/overview", response_model=AnalyticsOverview)
async def get_analytics_overview(db: DbDep) -> AnalyticsOverview:
    """Return real aggregate opportunity counts from PostgreSQL."""
    now = datetime.now(timezone.utc)
    week_out = now + timedelta(days=7)
    try:
        total_events = (await db.execute(select(func.count(Event.id)))).scalar_one()
        published_events = (
            await db.execute(select(func.count(Event.id)).where(Event.status == "published"))
        ).scalar_one()
        upcoming_deadlines_7d = (
            await db.execute(
                select(func.count(Event.id)).where(
                    Event.status == "published",
                    Event.registration_deadline.is_not(None),
                    Event.registration_deadline >= now,
                    Event.registration_deadline <= week_out,
                )
            )
        ).scalar_one()
        cat_rows = (
            await db.execute(
                select(Event.category, func.count(Event.id))
                .where(Event.status == "published")
                .group_by(Event.category)
                .order_by(func.count(Event.id).desc())
                .limit(10)
            )
        ).all()
        city_rows = (
            await db.execute(
                select(Event.city, func.count(Event.id))
                .where(Event.status == "published", Event.city.is_not(None))
                .group_by(Event.city)
                .order_by(func.count(Event.id).desc())
                .limit(10)
            )
        ).all()
        fmt_rows = (
            await db.execute(
                select(Event.format, func.count(Event.id))
                .where(Event.status == "published")
                .group_by(Event.format)
                .order_by(func.count(Event.id).desc())
            )
        ).all()
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("analytics.overview", "postgresql", error, route="/analytics/overview", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Analytics service temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise

    return AnalyticsOverview(
        total_events=total_events,
        published_events=published_events,
        upcoming_deadlines_7d=upcoming_deadlines_7d,
        events_by_category=[CountBucket(label=str(k), count=int(v)) for k, v in cat_rows],
        events_by_city=[CountBucket(label=str(k), count=int(v)) for k, v in city_rows],
        events_by_format=[CountBucket(label=str(k), count=int(v)) for k, v in fmt_rows],
        computed_at=now,
    )


@router.post("/events", status_code=status.HTTP_202_ACCEPTED)
async def record_activity_event(
    body: ActivityEventIn,
    db: DbDep,
    user_id: OptionalUserIdDep,
) -> dict[str, str]:
    """Record a privacy-conscious non-PII analytics event."""
    safe_meta = {k: v for k, v in body.meta.items() if k in _ALLOWED_META_KEYS}
    parsed_uid: uuid.UUID | None = None
    if user_id:
        try:
            parsed_uid = uuid.UUID(str(user_id))
        except ValueError:
            parsed_uid = None
    try:
        db.add(
            AnalyticsEvent(
                user_id=parsed_uid,
                event_type=body.event_type,
                related_event_id=body.related_event_id,
                meta=safe_meta or None,
            )
        )
        await db.commit()
    except Exception as error:
        await db.rollback()
        if is_database_unavailable(error):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Analytics service temporarily unavailable",
            ) from None
        raise
    return {"status": "accepted"}


@router.get("/ops", response_model=AnalyticsOpsResponse)
async def get_analytics_ops(
    response: Response,
    db: DbDep,
    _admin: User = Depends(require_admin),
) -> AnalyticsOpsResponse:
    """Admin-only operational metrics: recent job runs and 7-day activity counts."""
    response.headers["Cache-Control"] = "no-store"
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    try:
        runs = (
            await db.execute(select(JobRun).order_by(JobRun.started_at.desc()).limit(25))
        ).scalars().all()
        activity_rows = (
            await db.execute(
                select(AnalyticsEvent.event_type, func.count(AnalyticsEvent.id))
                .where(AnalyticsEvent.created_at >= week_ago)
                .group_by(AnalyticsEvent.event_type)
                .order_by(func.count(AnalyticsEvent.id).desc())
            )
        ).all()
    except Exception as error:
        if is_database_unavailable(error):
            log_dependency_failure("analytics.ops", "postgresql", error, route="/analytics/ops", method="GET")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Analytics ops temporarily unavailable",
                headers={"Retry-After": "5"},
            ) from None
        raise

    return AnalyticsOpsResponse(
        recent_job_runs=[
            JobRunSummary(
                id=r.id,
                job_name=r.job_name,
                status=r.status,
                attempts=r.attempts,
                started_at=r.started_at,
                finished_at=r.finished_at,
                duration_ms=r.duration_ms,
                summary=r.summary,
                error=r.error[:500] if r.error else None,
            )
            for r in runs
        ],
        activity_counts_7d=[CountBucket(label=str(k), count=int(v)) for k, v in activity_rows],
        computed_at=now,
    )


class SourceCatalogItem(BaseModel):
    name: str
    label: str
    source_type: str
    policy_status: str
    enabled_by_default: bool
    freshness_sla_hours: int
    region: str
    access_notes: str


@router.get("/sources", response_model=list[SourceCatalogItem])
async def get_source_catalog(
    response: Response,
    _admin: User = Depends(require_admin),
) -> list[SourceCatalogItem]:
    """Admin-only view of configured event ingestion sources and policy statuses."""
    import sys
    from pathlib import Path

    repo_root = Path(__file__).resolve().parents[4]
    if str(repo_root) not in sys.path:
        sys.path.insert(0, str(repo_root))
    from scrapers.registry import list_source_catalog

    response.headers["Cache-Control"] = "no-store"
    return [
        SourceCatalogItem(
            name=item.name,
            label=item.label,
            source_type=item.source_type,
            policy_status=item.policy_status,
            enabled_by_default=item.enabled_by_default,
            freshness_sla_hours=item.freshness_sla_hours,
            region=item.region,
            access_notes=item.access_notes,
        )
        for item in list_source_catalog()
    ]
