"""Community event submission and admin moderation endpoints."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select

from app.core.exceptions import is_database_unavailable
from app.core.permissions import get_current_active_user, require_admin
from app.dependencies import DbDep
from app.logging_config import log_dependency_failure
from app.models.admin_audit import AdminAuditLog
from app.models.event import Event
from app.models.event_submission import EventSubmission
from app.models.user import User
from app.schemas.submission import (
    EventSubmissionCreate,
    EventSubmissionList,
    EventSubmissionRead,
    EventSubmissionReview,
    SubmissionStatus,
)

router = APIRouter(prefix="/submissions", tags=["submissions"])


def _unavailable(error: Exception, op: str, method: str) -> HTTPException:
    log_dependency_failure(op, "postgresql", error, route="/submissions", method=method)
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Submissions service temporarily unavailable",
        headers={"Retry-After": "5"},
    )


@router.post("", response_model=EventSubmissionRead, status_code=status.HTTP_201_CREATED)
async def create_submission(
    body: EventSubmissionCreate,
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> EventSubmissionRead:
    """Submit a new event for moderation. Never auto-publishes into public events."""
    response.headers["Cache-Control"] = "no-store"
    row = EventSubmission(
        submitted_by=user.id,
        title=body.title.strip(),
        description=body.description.strip() if body.description else None,
        organizer=body.organizer.strip() if body.organizer else None,
        category=body.category.strip(),
        event_type=body.event_type.strip() if body.event_type else None,
        format=body.format,
        city=body.city.strip() if body.city else None,
        venue=body.venue.strip() if body.venue else None,
        start_date=body.start_date,
        end_date=body.end_date,
        registration_deadline=body.registration_deadline,
        registration_url=body.registration_url,
        source_url=body.source_url,
        prize_pool=body.prize_pool.strip() if body.prize_pool else None,
        eligibility=body.eligibility.strip() if body.eligibility else None,
        status="pending",
    )
    try:
        db.add(row)
        await db.commit()
        await db.refresh(row)
    except Exception as error:
        await db.rollback()
        if is_database_unavailable(error):
            raise _unavailable(error, "submissions.create", "POST") from None
        raise
    return EventSubmissionRead.model_validate(row)


@router.get("/mine", response_model=EventSubmissionList)
async def list_my_submissions(
    response: Response,
    db: DbDep,
    user: User = Depends(get_current_active_user),
) -> EventSubmissionList:
    """Return submissions owned by the authenticated user only."""
    response.headers["Cache-Control"] = "no-store"
    try:
        rows = (
            await db.execute(
                select(EventSubmission)
                .where(EventSubmission.submitted_by == user.id)
                .order_by(EventSubmission.created_at.desc())
                .limit(50)
            )
        ).scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            raise _unavailable(error, "submissions.mine", "GET") from None
        raise
    return EventSubmissionList(
        data=[EventSubmissionRead.model_validate(r) for r in rows],
        total=len(rows),
    )


@router.get("", response_model=EventSubmissionList)
async def list_submissions_admin(
    response: Response,
    db: DbDep,
    _admin: User = Depends(require_admin),
    status_filter: SubmissionStatus | None = Query(None, alias="status"),
) -> EventSubmissionList:
    """Admin-only moderation queue listing."""
    response.headers["Cache-Control"] = "no-store"
    criteria = []
    if status_filter is not None:
        criteria.append(EventSubmission.status == status_filter)
    try:
        total = (await db.execute(select(func.count(EventSubmission.id)).where(*criteria))).scalar_one()
        rows = (
            await db.execute(
                select(EventSubmission)
                .where(*criteria)
                .order_by(EventSubmission.created_at.desc())
                .limit(100)
            )
        ).scalars().all()
    except Exception as error:
        if is_database_unavailable(error):
            raise _unavailable(error, "submissions.admin.list", "GET") from None
        raise
    return EventSubmissionList(
        data=[EventSubmissionRead.model_validate(r) for r in rows],
        total=total,
    )


@router.post("/{submission_id}/review", response_model=EventSubmissionRead)
async def review_submission(
    submission_id: uuid.UUID,
    body: EventSubmissionReview,
    response: Response,
    db: DbDep,
    admin: User = Depends(require_admin),
) -> EventSubmissionRead:
    """Admin-only moderation action: approve (publishes Event), reject, or request changes."""
    response.headers["Cache-Control"] = "no-store"
    now = datetime.now(timezone.utc)
    try:
        sub = await db.get(EventSubmission, submission_id)
        if sub is None:
            raise HTTPException(status_code=404, detail="Submission not found")
        if sub.status == "approved":
            raise HTTPException(status_code=409, detail="Submission has already been approved")

        if body.action == "approve":
            # Prevent duplicate event creation by checking matching source_url or (title, start_date).
            existing_event = None
            if sub.source_url:
                existing_event = (
                    await db.execute(select(Event).where(Event.source_url == sub.source_url).limit(1))
                ).scalar_one_or_none()
            if existing_event is None and sub.start_date is not None:
                existing_event = (
                    await db.execute(
                        select(Event)
                        .where(func.lower(Event.title) == sub.title.strip().lower(), Event.start_date == sub.start_date)
                        .limit(1)
                    )
                ).scalar_one_or_none()

            if existing_event is None:
                event = Event(
                    title=sub.title,
                    description=sub.description,
                    organizer=sub.organizer,
                    category=sub.category,
                    event_type=sub.event_type,
                    format=sub.format,
                    city=sub.city,
                    venue=sub.venue,
                    start_date=sub.start_date,
                    end_date=sub.end_date,
                    registration_deadline=sub.registration_deadline,
                    registration_url=sub.registration_url,
                    source_url=sub.source_url,
                    prize_pool=sub.prize_pool,
                    status="published",
                    published_at=now,
                    last_verified_at=now,
                )
                db.add(event)
                await db.flush()
                sub.published_event_id = event.id
            else:
                sub.published_event_id = existing_event.id

            sub.status = "approved"
        elif body.action == "reject":
            sub.status = "rejected"
        else:
            sub.status = "changes_requested"

        sub.moderation_note = body.moderation_note.strip() if body.moderation_note else None
        sub.reviewed_by = admin.id
        sub.reviewed_at = now

        db.add(
            AdminAuditLog(
                actor_id=admin.id,
                actor_label=admin.email,
                action=f"submission:{body.action}",
                target_type="event_submission",
                target_id=sub.id,
            )
        )
        await db.commit()
        await db.refresh(sub)
    except HTTPException:
        raise
    except Exception as error:
        await db.rollback()
        if is_database_unavailable(error):
            raise _unavailable(error, "submissions.admin.review", "POST") from None
        raise
    return EventSubmissionRead.model_validate(sub)
