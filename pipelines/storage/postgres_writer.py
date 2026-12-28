"""Idempotent PostgreSQL writer for normalized event batches.

Writes directly into the existing HackTrack `events` SQLAlchemy model and
isolates per-record failures so one malformed row never aborts an entire batch.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event
from pipelines.deduplication.merge_engine import deduplicate_events

_VALID_STATUSES = {"draft", "published", "cancelled", "completed"}
_VALID_FORMATS = {"online", "offline", "hybrid"}
_VALID_DIFFICULTIES = {"beginner", "intermediate", "advanced", "all_levels"}


@dataclass
class IngestionReport:
    total_input: int = 0
    deduplicated_count: int = 0
    inserted: int = 0
    updated: int = 0
    failed: int = 0
    errors: list[str] = field(default_factory=list)


def _validate_record(record: dict) -> tuple[bool, str | None]:
    title = (record.get("title") or "").strip()
    if not title:
        return False, "missing required title"
    category = (record.get("category") or "").strip()
    if not category:
        return False, "missing required category"
    start_date = record.get("start_date")
    end_date = record.get("end_date")
    if start_date and end_date and end_date < start_date:
        return False, "end_date precedes start_date"
    fmt = record.get("format") or "online"
    if fmt not in _VALID_FORMATS:
        return False, f"invalid format: {fmt}"
    difficulty = record.get("difficulty")
    if difficulty is not None and difficulty not in _VALID_DIFFICULTIES:
        return False, f"invalid difficulty: {difficulty}"
    return True, None


async def _find_existing_event(db: AsyncSession, record: dict) -> Event | None:
    source_url = (record.get("source_url") or "").strip()
    if source_url:
        stmt = select(Event).where(Event.source_url == source_url).limit(1)
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if existing is not None:
            return existing

    title = record["title"].strip().lower()
    start_date = record.get("start_date")
    if start_date is not None:
        stmt = (
            select(Event)
            .where(func.lower(Event.title) == title, Event.start_date == start_date)
            .limit(1)
        )
        return (await db.execute(stmt)).scalar_one_or_none()
    return None


async def upsert_events(
    db: AsyncSession,
    records: list[dict],
    *,
    default_status: str = "published",
) -> IngestionReport:
    """Upsert normalized event dicts into PostgreSQL with per-record isolation."""
    if default_status not in _VALID_STATUSES:
        raise ValueError(f"Invalid default_status: {default_status}")

    report = IngestionReport(total_input=len(records))
    deduped = deduplicate_events(records)
    report.deduplicated_count = len(deduped)
    now = datetime.now(timezone.utc)

    for idx, record in enumerate(deduped):
        valid, reason = _validate_record(record)
        if not valid:
            report.failed += 1
            report.errors.append(f"record[{idx}]: {reason}")
            continue

        try:
            async with db.begin_nested():
                existing = await _find_existing_event(db, record)
                if existing is not None:
                    if not existing.description and record.get("description"):
                        existing.description = record["description"]
                    for attr in (
                        "event_type",
                        "difficulty",
                        "end_date",
                        "registration_deadline",
                        "venue",
                        "address",
                        "city",
                        "state",
                        "country",
                        "pincode",
                        "location",
                        "prize_pool",
                        "organizer",
                        "organizer_url",
                        "registration_url",
                        "cover_image_url",
                    ):
                        if not getattr(existing, attr) and record.get(attr):
                            setattr(existing, attr, record[attr])
                    if record.get("tags"):
                        merged_tags = list(dict.fromkeys([*(existing.tags or []), *record["tags"]]))
                        existing.tags = merged_tags
                    if record.get("required_skills"):
                        merged_skills = list(
                            dict.fromkeys([*(existing.required_skills or []), *record["required_skills"]])
                        )
                        existing.required_skills = merged_skills
                    existing.last_verified_at = now
                    report.updated += 1
                else:
                    lifecycle = record.get("status") if record.get("status") in _VALID_STATUSES else default_status
                    event = Event(
                        title=record["title"].strip()[:512],
                        description=record.get("description"),
                        category=record["category"].strip()[:100],
                        event_type=record.get("event_type"),
                        tags=list(record.get("tags") or []),
                        required_skills=list(record.get("required_skills") or []),
                        difficulty=record.get("difficulty"),
                        start_date=record.get("start_date"),
                        end_date=record.get("end_date"),
                        registration_deadline=record.get("registration_deadline"),
                        timezone=record.get("timezone") or "Asia/Kolkata",
                        location=record.get("location"),
                        format=record.get("format") or "online",
                        venue=record.get("venue"),
                        address=record.get("address"),
                        city=record.get("city"),
                        state=record.get("state"),
                        country=record.get("country"),
                        pincode=record.get("pincode"),
                        latitude=record.get("latitude"),
                        longitude=record.get("longitude"),
                        location_precision=record.get("location_precision"),
                        location_source=record.get("location_source"),
                        prize_pool=record.get("prize_pool"),
                        organizer=record.get("organizer"),
                        organizer_url=record.get("organizer_url"),
                        registration_url=record.get("registration_url"),
                        source_url=record.get("source_url"),
                        cover_image_url=record.get("cover_image_url"),
                        status=lifecycle,
                        published_at=now if lifecycle == "published" else None,
                        last_verified_at=now,
                    )
                    db.add(event)
                    report.inserted += 1
        except Exception as exc:  # noqa: BLE001 - per-record isolation boundary
            report.failed += 1
            report.errors.append(f"record[{idx}]: {type(exc).__name__}: {exc}")

    await db.commit()
    return report
