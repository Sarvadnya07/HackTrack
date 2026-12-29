"""Saved-events API response contracts."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.event import EventPagination, EventRead

ParticipationStatus = Literal[
    "interested",
    "saved",
    "applied",
    "participating",
    "completed",
    "not_pursuing",
]


class SavedEventUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    saved_status: ParticipationStatus


class SavedEventRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event: EventRead
    saved_at: datetime
    saved_status: str


class SavedEventList(BaseModel):
    model_config = ConfigDict(extra="forbid")

    data: list[SavedEventRead]
    pagination: EventPagination
