"""Pydantic schemas for PostgreSQL-backed event search."""

from pydantic import BaseModel

from app.schemas.event import EventPagination, EventRead


class SearchResponse(BaseModel):
    data: list[EventRead]
    pagination: EventPagination
    query: str | None = None
    engine: str = "postgresql"
