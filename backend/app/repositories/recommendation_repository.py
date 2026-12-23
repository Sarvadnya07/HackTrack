"""Bounded PostgreSQL queries for recommendation candidates and saved history."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event
from app.models.saved_event import SavedEvent

MAX_CANDIDATE_EVENTS = 500


class RecommendationRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_saved_published_events(self, user_id: uuid.UUID) -> list[Event]:
        """Load only this user's saved published events in one query."""
        statement = (
            select(Event)
            .join(SavedEvent, SavedEvent.event_id == Event.id)
            .where(
                SavedEvent.user_id == user_id,
                Event.status == "published",
            )
            .order_by(Event.id.asc())
        )
        result = await self.db.execute(statement)
        return list(result.scalars().all())

    async def list_candidates(
        self,
        user_id: uuid.UUID,
        *,
        category: str | None = None,
        event_type: str | None = None,
        city: str | None = None,
        difficulty: str | None = None,
        limit: int = MAX_CANDIDATE_EVENTS,
        now: datetime | None = None,
    ) -> list[Event]:
        """Select a bounded set of eligible, unsaved published events.

        Lifecycle, schedule eligibility, safe filters and the saved-event
        exclusion are applied in PostgreSQL before scoring. Ordering is stable
        so the bounded candidate window is reproducible.
        """
        current_now = now or datetime.now(timezone.utc)
        today = current_now.date()
        saved_by_user = exists().where(
            SavedEvent.user_id == user_id,
            SavedEvent.event_id == Event.id,
        )
        criteria = [
            Event.status == "published",
            or_(Event.end_date.is_(None), Event.end_date >= today),
            or_(
                Event.registration_deadline.is_(None),
                Event.registration_deadline >= current_now,
            ),
            ~saved_by_user,
        ]
        if category and category.strip():
            criteria.append(Event.category.ilike(category.strip()))
        if event_type and event_type.strip():
            criteria.append(Event.event_type.ilike(event_type.strip()))
        if city and city.strip():
            criteria.append(Event.city.ilike(city.strip()))
        if difficulty:
            criteria.append(Event.difficulty == difficulty)

        statement = (
            select(Event)
            .where(*criteria)
            .order_by(Event.start_date.asc().nullslast(), Event.id.asc())
            .limit(max(1, min(int(limit), MAX_CANDIDATE_EVENTS)))
        )
        result = await self.db.execute(statement)
        return list(result.scalars().all())
