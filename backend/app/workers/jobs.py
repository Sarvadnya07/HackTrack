"""Registered operational background jobs for HackTrack."""

from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event
from app.services.notifications.trigger_service import (
    generate_deadline_reminders,
    generate_recommendation_alerts,
    generate_saved_event_status_alerts,
)
from app.workers.job_runner import JobFunc

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))


async def deadline_reminders_job(db: AsyncSession) -> dict:
    created = await generate_deadline_reminders(db, days_ahead=3)
    return {"notifications_created": created, "days_ahead": 3}


async def saved_event_updates_job(db: AsyncSession) -> dict:
    created = await generate_saved_event_status_alerts(db)
    return {"notifications_created": created}


async def recommendation_alerts_job(db: AsyncSession) -> dict:
    created = await generate_recommendation_alerts(db, max_per_user=2)
    return {"notifications_created": created, "max_per_user": 2}


async def detect_stale_events_job(db: AsyncSession) -> dict:
    """Flag published events whose end_date (or start_date) has passed as completed."""
    today = datetime.now(timezone.utc).date()
    stale_cutoff = today - timedelta(days=1)
    rows = (
        await db.execute(
            select(Event).where(
                Event.status == "published",
                Event.end_date.is_not(None),
                Event.end_date < stale_cutoff,
            )
        )
    ).scalars().all()
    for event in rows:
        event.status = "completed"
    await db.commit()
    return {"events_marked_completed": len(rows)}


async def ingest_devpost_job(db: AsyncSession) -> dict:
    """Fetch public Devpost hackathons, normalize, deduplicate, and upsert into Postgres."""
    from pipelines.storage.postgres_writer import upsert_events
    from scrapers.registry import get_scraper
    from scrapers.sources.devpost_scraper import normalize_raw_event

    scraper = get_scraper("devpost")
    raw_events = await scraper.fetch_events(limit=20)
    normalized = [normalize_raw_event(item) for item in raw_events]
    report = await upsert_events(db, normalized)
    return {
        "source": "devpost",
        "total_input": report.total_input,
        "inserted": report.inserted,
        "updated": report.updated,
        "failed": report.failed,
    }


JOB_REGISTRY: dict[str, JobFunc] = {
    "deadline_reminders": deadline_reminders_job,
    "saved_event_updates": saved_event_updates_job,
    "recommendation_alerts": recommendation_alerts_job,
    "detect_stale_events": detect_stale_events_job,
    "ingest_devpost": ingest_devpost_job,
}
