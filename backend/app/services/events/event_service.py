"""Event visibility and lifecycle rules."""

from datetime import date, datetime, timezone
from uuid import UUID

from app.repositories.event_repository import EventRepository


class EventService:
    def __init__(self, repository: EventRepository):
        self.repository = repository

    async def list_public(self, **filters):
        events, total = await self.repository.list_public(**filters)
        return events, total

    async def get_public(self, event_id: UUID):
        return await self.repository.get_public(event_id)

    @staticmethod
    def is_expired(
        event,
        today: date | None = None,
        now: datetime | None = None,
    ) -> bool:
        """Expired is derived from schedule; it does not mutate lifecycle status."""
        current_now = now or datetime.now(timezone.utc)
        today = today or current_now.date()
        deadline = event.registration_deadline
        if deadline is not None and deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        return (event.end_date is not None and event.end_date < today) or (
            deadline is not None and deadline < current_now
        )
