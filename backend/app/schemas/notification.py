"""Pydantic schemas for persistent user notifications."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.event import EventPagination

NotificationPriority = Literal["high", "normal", "low"]


class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    type: str
    title: str
    message: str
    related_event_id: uuid.UUID | None = None
    priority: NotificationPriority
    is_read: bool
    delivery_metadata: dict | None = None
    created_at: datetime


class NotificationList(BaseModel):
    data: list[NotificationRead]
    pagination: EventPagination
    unread_count: int


class NotificationUnreadCount(BaseModel):
    unread_count: int


class NotificationCreate(BaseModel):
    type: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=255)
    message: str = Field(min_length=1, max_length=2000)
    related_event_id: uuid.UUID | None = None
    priority: NotificationPriority = "normal"
    dedupe_key: str | None = Field(default=None, max_length=160)
