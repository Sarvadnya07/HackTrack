"""Public event API contract. Datetimes are ISO 8601; naive inputs are rejected."""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator


class EventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str
    description: str | None
    category: str
    event_type: str | None
    tags: list[str]
    required_skills: list[str]
    difficulty: str | None
    start_date: date | None
    end_date: date | None
    registration_deadline: datetime | None
    timezone: str
    location: str | None
    format: Literal["online", "offline", "hybrid"]
    venue: str | None
    address: str | None
    city: str | None
    state: str | None
    country: str | None
    pincode: str | None
    prize_pool: str | None
    organizer: str | None
    organizer_url: str | None
    registration_url: str | None
    source_url: str | None
    cover_image_url: str | None
    # Optional verified coordinates with provenance. Nullable when the event
    # has no verified map location.
    latitude: float | None = None
    longitude: float | None = None
    location_precision: str | None = None
    location_source: str | None = None
    location_geocoded_at: str | None = None
    status: Literal["draft", "published", "cancelled", "completed"]
    published_at: datetime | None
    first_seen_at: datetime
    last_verified_at: datetime | None
    created_at: datetime
    updated_at: datetime


class EventList(BaseModel):
    data: list[EventRead]
    pagination: "EventPagination"


class EventPagination(BaseModel):
    page: int
    page_size: int
    total: int
    has_next: bool


class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=512)
    description: str | None = None
    category: str = Field(min_length=1, max_length=100)
    event_type: str | None = None
    tags: list[str] = Field(default_factory=list)
    required_skills: list[str] = Field(default_factory=list)
    difficulty: Literal["beginner", "intermediate", "advanced", "all_levels"] | None = None
    start_date: date | None = None
    end_date: date | None = None
    registration_deadline: datetime | None = None
    timezone: str = "UTC"
    location: str | None = None
    format: Literal["online", "offline", "hybrid"] = "online"
    venue: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    pincode: str | None = None
    organizer: str | None = None
    organizer_url: HttpUrl | None = None
    registration_url: HttpUrl | None = None
    source_url: HttpUrl | None = None

    @field_validator("registration_deadline")
    @classmethod
    def require_aware_deadline(cls, value):
        if value is not None and value.utcoffset() is None:
            raise ValueError("registration_deadline must include a timezone")
        return value

    @model_validator(mode="after")
    def validate_date_order(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class SaveEventRequest(BaseModel):
    status: Literal["saved", "interested", "registered", "attended"]


# ─── Map event response ─────────────────────────────────────────


class MapEventItem(BaseModel):
    event: EventRead
    latitude: float
    longitude: float
    location_precision: str | None = None
    location_source: str | None = None


class MapMeta(BaseModel):
    total: int
    unmapped_count: int
    truncated: bool


class MapResponse(BaseModel):
    data: list[MapEventItem]
    meta: MapMeta
