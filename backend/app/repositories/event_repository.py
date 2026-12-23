"""Event query construction and persistence reads."""

from datetime import date
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event

# Public lifecycle statuses exposed through discovery endpoints.
PUBLIC_EVENT_STATUSES = ("published", "cancelled", "completed")


class EventRepository:
    SORTS = {"start_date": Event.start_date, "created_at": Event.created_at,
             "published_at": Event.published_at, "registration_deadline": Event.registration_deadline,
             "title": Event.title}

    def __init__(self, db: AsyncSession):
        self.db = db

    def _public_criteria(self):
        return [Event.status.in_(PUBLIC_EVENT_STATUSES)]

    async def list_public(self, *, page: int, page_size: int, search: str | None = None,
                          category: str | None = None, event_type: str | None = None,
                          start_from: date | None = None, start_to: date | None = None,
                          city: str | None = None, difficulty: str | None = None,
                          sort_by: str = "start_date", sort_order: str = "asc"):
        criteria = [Event.status.in_(("published", "cancelled", "completed"))]
        if search:
            term = f"%{search.strip()}%"
            criteria.append(Event.title.ilike(term) | Event.description.ilike(term))
        if category: criteria.append(Event.category.ilike(category.strip()))
        if event_type: criteria.append(Event.event_type.ilike(event_type.strip()))
        if start_from: criteria.append(Event.start_date >= start_from)
        if start_to: criteria.append(Event.start_date <= start_to)
        if city: criteria.append(Event.city.ilike(city.strip()))
        if difficulty: criteria.append(Event.difficulty == difficulty)
        total = (await self.db.execute(select(func.count(Event.id)).where(*criteria))).scalar_one()
        column = self.SORTS[sort_by]
        ordering = column.desc().nullslast() if sort_order == "desc" else column.asc().nullslast()
        result = await self.db.execute(select(Event).where(*criteria).order_by(ordering, Event.id.asc()).offset((page-1)*page_size).limit(page_size))
        return list(result.scalars().all()), total

    async def get_public(self, event_id):
        result = await self.db.execute(select(Event).where(
            Event.id == event_id,
            Event.status.in_(("published", "cancelled", "completed")),
        ))
        return result.scalar_one_or_none()

    async def get_by_id(self, event_id):
        return await self.db.get(Event, event_id)

    async def list_map(
        self,
        *,
        west: float | None = None,
        south: float | None = None,
        east: float | None = None,
        north: float | None = None,
        search: str | None = None,
        category: str | None = None,
        event_type: str | None = None,
        start_from: date | None = None,
        start_to: date | None = None,
        city: str | None = None,
        difficulty: str | None = None,
        limit: int = 200,
    ) -> tuple[list[Event], int, int, bool]:
        """Return mapped public events within an optional bounding box.

        Returns (events, total_eligible, unmapped_count, truncated).
        """
        criteria = self._public_criteria()
        if search:
            term = f"%{search.strip()}%"
            criteria.append(Event.title.ilike(term) | Event.description.ilike(term))
        if category: criteria.append(Event.category.ilike(category.strip()))
        if event_type: criteria.append(Event.event_type.ilike(event_type.strip()))
        if start_from: criteria.append(Event.start_date >= start_from)
        if start_to: criteria.append(Event.start_date <= start_to)
        if city: criteria.append(Event.city.ilike(city.strip()))
        if difficulty: criteria.append(Event.difficulty == difficulty)

        total = (await self.db.execute(select(func.count(Event.id)).where(*criteria))).scalar_one()

        unmapped_criteria = list(criteria) + [
            Event.latitude.is_(None), Event.longitude.is_(None),
        ]
        unmapped_count = (await self.db.execute(
            select(func.count(Event.id)).where(*unmapped_criteria)
        )).scalar_one()

        map_criteria = list(criteria) + [
            Event.latitude.is_not(None), Event.longitude.is_not(None),
        ]
        if west is not None or south is not None or east is not None or north is not None:
            if west is None or south is None or east is None or north is None:
                raise ValueError("west, south, east and north must be supplied together")
            map_criteria += [
                Event.latitude >= south,
                Event.latitude <= north,
                Event.longitude >= west,
                Event.longitude <= east,
            ]

        result = await self.db.execute(
            select(Event).where(*map_criteria)
            .order_by(Event.city.asc().nullslast(), Event.title.asc(), Event.id.asc())
            .limit(limit + 1)
        )
        rows = list(result.scalars().all())
        truncated = len(rows) > limit
        if truncated:
            rows = rows[:limit]
        return rows, total, unmapped_count, truncated
