"""Pydantic schemas for moderated community event submissions."""

import uuid
from datetime import date, datetime
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SubmissionStatus = Literal["pending", "approved", "rejected", "changes_requested"]
EventFormat = Literal["online", "offline", "hybrid"]
ReviewAction = Literal["approve", "reject", "request_changes"]


def _validate_http_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("URL must start with http:// or https://")
    return cleaned


class EventSubmissionCreate(BaseModel):
    title: str = Field(min_length=3, max_length=512)
    description: str | None = Field(default=None, max_length=5000)
    organizer: str | None = Field(default=None, max_length=255)
    category: str = Field(min_length=2, max_length=100)
    event_type: str | None = Field(default=None, max_length=100)
    format: EventFormat = "online"
    city: str | None = Field(default=None, max_length=120)
    venue: str | None = Field(default=None, max_length=512)
    start_date: date | None = None
    end_date: date | None = None
    registration_deadline: datetime | None = None
    registration_url: str | None = Field(default=None, max_length=2048)
    source_url: str | None = Field(default=None, max_length=2048)
    prize_pool: str | None = Field(default=None, max_length=100)
    eligibility: str | None = Field(default=None, max_length=255)

    @field_validator("registration_url", "source_url")
    @classmethod
    def check_urls(cls, value: str | None) -> str | None:
        return _validate_http_url(value)

    @model_validator(mode="after")
    def check_date_order(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class EventSubmissionReview(BaseModel):
    action: ReviewAction
    moderation_note: str | None = Field(default=None, max_length=1000)


class EventSubmissionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    submitted_by: uuid.UUID
    title: str
    description: str | None
    organizer: str | None
    category: str
    event_type: str | None
    format: EventFormat
    city: str | None
    venue: str | None
    start_date: date | None
    end_date: date | None
    registration_deadline: datetime | None
    registration_url: str | None
    source_url: str | None
    prize_pool: str | None
    eligibility: str | None
    status: SubmissionStatus
    moderation_note: str | None
    reviewed_by: uuid.UUID | None
    reviewed_at: datetime | None
    published_event_id: uuid.UUID | None
    created_at: datetime
    updated_at: datetime


class EventSubmissionList(BaseModel):
    data: list[EventSubmissionRead]
    total: int
