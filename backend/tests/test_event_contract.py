from datetime import date, datetime
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.models.event import Event
from app.schemas.event import EventCreate, EventRead
from app.services.events.event_service import EventService


def test_event_create_rejects_naive_deadline_and_reversed_dates():
    with pytest.raises(ValidationError):
        EventCreate(title="Event", category="Hackathon", registration_deadline=datetime(2026, 1, 1))
    with pytest.raises(ValidationError):
        EventCreate(title="Event", category="Hackathon", start_date=date(2026, 2, 1), end_date=date(2026, 1, 1))


def test_event_create_rejects_invalid_urls_and_location_format():
    with pytest.raises(ValidationError):
        EventCreate(title="Event", category="Hackathon", registration_url="javascript:alert(1)")
    with pytest.raises(ValidationError):
        EventCreate(title="Event", category="Hackathon", format="somewhere")


def test_public_schema_contains_only_event_contract_fields():
    event = Event(
        id=uuid4(), title="Sample", category="Hackathon", tags=[], required_skills=[],
        format="online", status="published", timezone="UTC", participants_count=0,
        created_at=datetime.now().astimezone(), updated_at=datetime.now().astimezone(),
        first_seen_at=datetime.now().astimezone(),
    )
    payload = EventRead.model_validate(event).model_dump()
    assert payload["status"] == "published"
    assert "relevance_score" not in payload
    assert "embedding_id" not in payload
    assert "participants_count" not in payload


def test_expired_is_derived_from_deadline_without_mutating_status():
    event = Event(status="published", end_date=date(2020, 1, 1), registration_deadline=None)
    assert EventService.is_expired(event, today=date(2026, 1, 1))
    assert event.status == "published"


def test_event_table_declares_lifecycle_and_schedule_constraints_and_practical_indexes():
    constraints = {constraint.name for constraint in Event.__table__.constraints}
    indexes = {index.name for index in Event.__table__.indexes}
    assert {"ck_events_status_valid", "ck_events_date_order", "ck_events_participants_nonnegative",
            "ck_events_difficulty_valid", "ck_events_format_valid"} <= constraints
    assert {"ix_events_lifecycle_status", "ix_events_category", "ix_events_start_date",
            "ix_events_registration_deadline", "ix_events_city", "ix_events_published_at"} <= indexes
