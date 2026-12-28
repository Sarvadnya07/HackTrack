"""Automated, deduplicated notification triggers and honest delivery channel stubs."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event
from app.models.notification import Notification, NotificationPreference
from app.models.saved_event import SavedEvent
from app.models.user import User
from app.repositories.recommendation_repository import RecommendationRepository
from app.services.recommendations.recommendation_service import RecommendationService

IST = timezone(timedelta(hours=5, minutes=30))


@dataclass(frozen=True)
class DeliveryResult:
    channel: str
    delivered: bool
    reason: str | None = None


class DeliveryChannel:
    channel_name: str = "unknown"

    async def send(self, user: User, title: str, message: str) -> DeliveryResult:
        raise NotImplementedError


class EmailDeliveryChannel(DeliveryChannel):
    channel_name = "email"

    async def send(self, user: User, title: str, message: str) -> DeliveryResult:
        # Honest boundary: no SMTP/ESP provider is configured in base settings.
        return DeliveryResult(channel=self.channel_name, delivered=False, reason="not_configured")


class TelegramDeliveryChannel(DeliveryChannel):
    channel_name = "telegram"

    async def send(self, user: User, title: str, message: str) -> DeliveryResult:
        return DeliveryResult(channel=self.channel_name, delivered=False, reason="not_configured")


class PushDeliveryChannel(DeliveryChannel):
    channel_name = "push"

    async def send(self, user: User, title: str, message: str) -> DeliveryResult:
        return DeliveryResult(channel=self.channel_name, delivered=False, reason="not_configured")


def _format_ist(dt: datetime) -> str:
    return dt.astimezone(IST).strftime("%d %b %Y, %I:%M %p IST")


async def _insert_notification_idempotent(
    db: AsyncSession,
    *,
    user_id,
    notification_type: str,
    title: str,
    message: str,
    dedupe_key: str,
    priority: str = "normal",
    related_event_id=None,
    delivery_metadata: dict | None = None,
) -> bool:
    """Insert a notification unless `(user_id, dedupe_key)` already exists."""
    stmt = (
        pg_insert(Notification)
        .values(
            user_id=user_id,
            type=notification_type,
            title=title[:255],
            message=message[:2000],
            related_event_id=related_event_id,
            priority=priority,
            dedupe_key=dedupe_key[:160],
            delivery_metadata=delivery_metadata or {"in_app": "stored"},
        )
        .on_conflict_do_nothing(
            index_elements=["user_id", "dedupe_key"],
            index_where=Notification.dedupe_key.is_not(None),
        )
    )
    result = await db.execute(stmt)
    return bool(result.rowcount and result.rowcount > 0)


async def _prefs_for_user(db: AsyncSession, user_id) -> NotificationPreference:
    pref = await db.get(NotificationPreference, user_id)
    if pref is not None:
        return pref
    return NotificationPreference(
        user_id=user_id,
        deadline_reminders=True,
        new_recommendations=True,
        saved_event_updates=True,
        email_enabled=False,
        telegram_enabled=False,
    )


async def generate_deadline_reminders(
    db: AsyncSession,
    *,
    days_ahead: int = 3,
    now: datetime | None = None,
) -> int:
    """Create deduplicated deadline reminder notifications for saved upcoming events."""
    current = now or datetime.now(timezone.utc)
    cutoff = current + timedelta(days=days_ahead)

    stmt = (
        select(SavedEvent.user_id, Event)
        .join(Event, SavedEvent.event_id == Event.id)
        .where(
            Event.status == "published",
            Event.registration_deadline.is_not(None),
            Event.registration_deadline >= current,
            Event.registration_deadline <= cutoff,
        )
    )
    rows = (await db.execute(stmt)).all()
    created = 0
    for user_id, event in rows:
        pref = await _prefs_for_user(db, user_id)
        if not pref.deadline_reminders:
            continue
        hours_left = max(0, int((event.registration_deadline - current).total_seconds() // 3600))
        bucket = "today" if hours_left <= 24 else f"{days_ahead}d"
        priority = "high" if hours_left <= 24 else "normal"
        title = f"Deadline soon: {event.title}"
        message = (
            f"Registration closes on {_format_ist(event.registration_deadline)} "
            f"(about {hours_left}h remaining)."
        )
        inserted = await _insert_notification_idempotent(
            db,
            user_id=user_id,
            notification_type="deadline",
            title=title,
            message=message,
            related_event_id=event.id,
            priority=priority,
            dedupe_key=f"deadline:{event.id}:{bucket}",
        )
        if inserted:
            created += 1

    await db.commit()
    return created


async def generate_saved_event_status_alerts(db: AsyncSession) -> int:
    """Notify users when a saved event has been marked cancelled."""
    stmt = (
        select(SavedEvent.user_id, Event)
        .join(Event, SavedEvent.event_id == Event.id)
        .where(Event.status == "cancelled")
    )
    rows = (await db.execute(stmt)).all()
    created = 0
    for user_id, event in rows:
        pref = await _prefs_for_user(db, user_id)
        if not pref.saved_event_updates:
            continue
        inserted = await _insert_notification_idempotent(
            db,
            user_id=user_id,
            notification_type="event_update",
            title=f"Event cancelled: {event.title}",
            message="An event you saved has been cancelled by the organizer.",
            related_event_id=event.id,
            priority="high",
            dedupe_key=f"status:{event.id}:cancelled",
        )
        if inserted:
            created += 1

    await db.commit()
    return created


async def generate_recommendation_alerts(
    db: AsyncSession,
    *,
    max_per_user: int = 2,
    now: datetime | None = None,
) -> int:
    """Create deduplicated alerts for top personalized recommendations (score > 0)."""
    current = now or datetime.now(timezone.utc)
    users = (await db.execute(select(User).where(User.is_active.is_(True)))).scalars().all()
    service = RecommendationService(RecommendationRepository(db))
    created = 0
    day_key = current.strftime("%Y-%m-%d")

    for user in users:
        pref = await _prefs_for_user(db, user.id)
        if not pref.new_recommendations:
            continue
        ranked, _total, mode = await service.get_recommendations(
            user, page=1, page_size=max_per_user, now=current
        )
        if mode != "personalized":
            continue
        for item in ranked:
            if item.relevance_score <= 0 or not item.reasons:
                continue
            reason_summary = "; ".join(r.label for r in item.reasons[:2])
            inserted = await _insert_notification_idempotent(
                db,
                user_id=user.id,
                notification_type="recommendation",
                title=f"Recommended: {item.event.title}",
                message=f"Matched your profile ({reason_summary}).",
                related_event_id=item.event.id,
                priority="normal",
                dedupe_key=f"rec:{item.event.id}:{day_key}",
            )
            if inserted:
                created += 1

    await db.commit()
    return created
