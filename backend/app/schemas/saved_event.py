"""Saved-events API response contracts."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.event import EventPagination, EventRead


class SavedEventRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: EventRead
    saved_at: datetime
    saved_status: str


class SavedEventList(BaseModel):
    model_config = ConfigDict(extra="forbid")

    data: list[SavedEventRead]
    pagination: EventPagination
