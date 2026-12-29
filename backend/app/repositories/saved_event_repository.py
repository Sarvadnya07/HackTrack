"""Persistence and query operations for user saved events."""

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event
from app.models.saved_event import SavedEvent

PUBLIC_EVENT_STATUSES = ("published", "cancelled", "completed")


class SavedEventRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_for_user(
        self,
        user_id: uuid.UUID,
        *,
        page: int,
        page_size: int,
        search: str | None = None,
        category: str | None = None,
        event_type: str | None = None,
        start_from: date | None = None,
        start_to: date | None = None,
        city: str | None = None,
        difficulty: str | None = None,
    ) -> tuple[list[tuple[SavedEvent, Event]], int]:
        criteria = [
            SavedEvent.user_id == user_id,
            Event.status.in_(PUBLIC_EVENT_STATUSES),
        ]
        if search:
            term = f"%{search.strip()}%"
            criteria.append(Event.title.ilike(term) | Event.description.ilike(term))
        if category:
            criteria.append(Event.category.ilike(category.strip()))
        if event_type:
            criteria.append(Event.event_type.ilike(event_type.strip()))
        if start_from:
            criteria.append(Event.start_date >= start_from)
        if start_to:
            criteria.append(Event.start_date <= start_to)
        if city:
            criteria.append(Event.city.ilike(city.strip()))
        if difficulty:
            criteria.append(Event.difficulty == difficulty)

        total = (
            await self.db.execute(
                select(func.count(SavedEvent.id))
                .select_from(SavedEvent)
                .join(Event, Event.id == SavedEvent.event_id)
                .where(*criteria)
            )
        ).scalar_one()
        result = await self.db.execute(
            select(SavedEvent, Event)
            .join(Event, Event.id == SavedEvent.event_id)
            .where(*criteria)
            .order_by(SavedEvent.created_at.desc(), SavedEvent.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = [(row[0], row[1]) for row in result.all()]
        return rows, total

    async def get_event(self, event_id: uuid.UUID) -> Event | None:
        return await self.db.get(Event, event_id)

    async def get_saved(self, user_id: uuid.UUID, event_id: uuid.UUID) -> SavedEvent | None:
        result = await self.db.execute(
            select(SavedEvent).where(
                SavedEvent.user_id == user_id,
                SavedEvent.event_id == event_id,
            )
        )
        return result.scalar_one_or_none()

    async def insert_saved(
        self,
        user_id: uuid.UUID,
        event_id: uuid.UUID,
        *,
        status: str = "saved",
    ) -> tuple[SavedEvent, bool]:
        now = datetime.now(timezone.utc)
        statement = (
            pg_insert(SavedEvent)
            .values(
                id=uuid.uuid4(),
                user_id=user_id,
                event_id=event_id,
                status=status,
                scratchpad=None,
                calendar_synced=False,
                created_at=now,
                updated_at=now,
            )
            .on_conflict_do_nothing(index_elements=["user_id", "event_id"])
            .returning(SavedEvent.id)
        )
        inserted_id = (await self.db.execute(statement)).scalar_one_or_none()
        row = await self.get_saved(user_id, event_id)
        if row is None:
            raise RuntimeError("Saved event insert did not produce a readable record")
        return row, inserted_id is not None

    async def delete_saved(self, user_id: uuid.UUID, event_id: uuid.UUID) -> int:
        result = await self.db.execute(
            delete(SavedEvent).where(
                SavedEvent.user_id == user_id,
                SavedEvent.event_id == event_id,
            )
        )
        return int(result.rowcount or 0)

    async def update_status(
        self,
        user_id: uuid.UUID,
        event_id: uuid.UUID,
        *,
        status: str,
    ) -> tuple[SavedEvent, Event] | None:
        saved = await self.get_saved(user_id, event_id)
        if saved is None:
            return None
        event = await self.get_event(event_id)
        if event is None or event.status == "draft":
            return None
        saved.status = status
        saved.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        return saved, event
