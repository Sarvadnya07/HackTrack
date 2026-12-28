"""Automated, deduplicated notification triggers and honest delivery channel stubs."""

from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone
from typing import TYPE_CHECKING

from app.models.event import Event
from app.models.notification import Notification, NotificationPreference
from app.models.saved_event import SavedEvent
from app.models.user import User
from app.repositories.recommendation_repository import RecommendationRepository
from app.services.recommendations.recommendation_service import RecommendationService
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    from app.services.notifications.email_service import (
        EmailAdapter,
        EmailDeliveryResult,
    )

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

    def __init__(
        self,
        *,
        resend_api_key: str | None = None,
        from_address: str | None = None,
        enabled: bool | None = None,
        adapter: EmailAdapter | None = None,
    ) -> None:
        self._resend_api_key = (
            resend_api_key if resend_api_key is not None else os.getenv("RESEND_API_KEY", "")
        )
        self._from_address = (
            from_address if from_address is not None else os.getenv("EMAIL_FROM", "")
        )
        if enabled is None:
            raw_enabled = os.getenv("EMAIL_NOTIFICATIONS_ENABLED", "")
            self._enabled = raw_enabled.strip().lower() in {"1", "true", "yes", "on"}
        else:
            self._enabled = bool(enabled)
        self._adapter = adapter

    def _get_adapter(self) -> EmailAdapter:
        if self._adapter is not None:
            return self._adapter
        from app.services.notifications.email_service import get_email_adapter

        return get_email_adapter(
            resend_api_key=self._resend_api_key,
            from_address=self._from_address,
            enabled=self._enabled,
        )

    async def send(self, user: User, title: str, message: str) -> EmailDeliveryResult:
        adapter = self._get_adapter()
        recipient = getattr(user, "email", "") or ""
        return await adapter.send(
            to=recipient,
            subject=title,
            text_body=message,
        )


async def dispatch_external_channels(
    user: User,
    pref: NotificationPreference,
    title: str,
    message: str,
    *,
    email_channel: EmailDeliveryChannel | None = None,
) -> dict[str, dict]:
    """Dispatch a newly created notification to enabled external channels."""
    metadata: dict[str, dict] = {
        "in_app": {"delivered": True, "reason": "stored"},
    }

    if not pref.email_enabled:
        metadata["email"] = {
            "delivered": False,
            "reason": "opted_out",
            "provider": "none",
        }
    else:
        channel = email_channel if email_channel is not None else EmailDeliveryChannel()
        result = await channel.send(user, title, message)
        metadata["email"] = {
            "delivered": bool(result.delivered),
            "reason": result.reason,
            "provider": getattr(result, "provider", "none"),
            "message_id": getattr(result, "message_id", None),
        }

    if not pref.telegram_enabled:
        metadata["telegram"] = {
            "delivered": False,
            "reason": "opted_out",
        }
    else:
        metadata["telegram"] = {
            "delivered": False,
            "reason": "not_configured",
        }

    return metadata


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


async def _insert_notification_returning_id(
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
):
    """Insert a notification unless `(user_id, dedupe_key)` already exists; return id if inserted."""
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
        .returning(Notification.id)
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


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
    inserted_id = await _insert_notification_returning_id(
        db,
        user_id=user_id,
        notification_type=notification_type,
        title=title,
        message=message,
        dedupe_key=dedupe_key,
        priority=priority,
        related_event_id=related_event_id,
        delivery_metadata=delivery_metadata,
    )
    return inserted_id is not None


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
    email_channel: EmailDeliveryChannel | None = None,
) -> int:
    """Create deduplicated deadline reminder notifications for saved upcoming events."""
    current = now or datetime.now(UTC)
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
        notification_id = await _insert_notification_returning_id(
            db,
            user_id=user_id,
            notification_type="deadline",
            title=title,
            message=message,
            related_event_id=event.id,
            priority=priority,
            dedupe_key=f"deadline:{event.id}:{bucket}",
        )
        if notification_id is not None:
            user = await db.get(User, user_id)
            if user is not None:
                delivery_metadata = await dispatch_external_channels(
                    user,
                    pref,
                    title,
                    message,
                    email_channel=email_channel,
                )
                await db.execute(
                    update(Notification)
                    .where(Notification.id == notification_id)
                    .values(delivery_metadata=delivery_metadata)
                )
            created += 1

    await db.commit()
    return created


async def generate_saved_event_status_alerts(
    db: AsyncSession,
    *,
    email_channel: EmailDeliveryChannel | None = None,
) -> int:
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
        title = f"Event cancelled: {event.title}"
        message = "An event you saved has been cancelled by the organizer."
        notification_id = await _insert_notification_returning_id(
            db,
            user_id=user_id,
            notification_type="event_update",
            title=title,
            message=message,
            related_event_id=event.id,
            priority="high",
            dedupe_key=f"status:{event.id}:cancelled",
        )
        if notification_id is not None:
            user = await db.get(User, user_id)
            if user is not None:
                delivery_metadata = await dispatch_external_channels(
                    user,
                    pref,
                    title,
                    message,
                    email_channel=email_channel,
                )
                await db.execute(
                    update(Notification)
                    .where(Notification.id == notification_id)
                    .values(delivery_metadata=delivery_metadata)
                )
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
    current = now or datetime.now(UTC)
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
