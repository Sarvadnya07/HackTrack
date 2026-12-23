"""Seed deterministic public events for HACK-CORE-02 browser tests.

Run only against an isolated local test database:
    HACKTRACK_SEED_DATABASE_URL=postgresql+asyncpg://... python scripts/seed_e2e_events.py
"""

import asyncio
import os
import sys
from datetime import date, datetime, timezone
from urllib.parse import urlparse
from uuid import UUID

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402

from app.models.event import Event  # noqa: E402

DATABASE_URL = os.environ.get("HACKTRACK_SEED_DATABASE_URL", "")
if not DATABASE_URL:
    raise SystemExit("Set HACKTRACK_SEED_DATABASE_URL to an isolated loopback test database.")
_parsed = urlparse(DATABASE_URL)
if _parsed.hostname not in {"127.0.0.1", "localhost"}:
    raise SystemExit("Refusing to seed a non-loopback database.")

PUBLIC_IDS = [UUID(f"00000000-0000-0000-0000-{number:012d}") for number in range(101, 116)]
DRAFT_ID = UUID("00000000-0000-0000-0000-000000000900")
CANCELLED_ID = UUID("00000000-0000-0000-0000-000000000901")
COMPLETED_ID = UUID("00000000-0000-0000-0000-000000000902")

CATEGORIES = ["Hackathon", "Workshop", "Design", "Conference"]
KINDS = ["hackathon", "workshop", "sprint", "conference"]
CITIES = ["Pune", "Mumbai", "Bangalore"]
DIFFICULTIES = ["beginner", "intermediate", "advanced", "all_levels"]
MONTHS = [(2027, month) for month in range(1, 13)] + [(2028, 1), (2028, 2), (2028, 3)]


def build_events() -> list[Event]:
    rows: list[Event] = []
    for index, event_id in enumerate(PUBLIC_IDS):
        number = index + 1
        year, month = MONTHS[index]
        nullable_tail = number == 15
        rows.append(
            Event(
                id=event_id,
                title=f"E2E Event {number:02d}" if number > 5 else [
                    "E2E Alpha AI Hackathon",
                    "E2E Beta Robotics Workshop",
                    "E2E Gamma Design Sprint",
                    "E2E Delta Cloud Summit",
                    "E2E Nebula Security Conference",
                ][index],
                description=None if nullable_tail else (
                    "Quantum agents and retrieval pipelines for developers."
                    if number == 1 else f"Seeded description for event {number:02d}."
                ),
                category="Meetup" if nullable_tail else CATEGORIES[index % len(CATEGORIES)],
                event_type=None if nullable_tail else KINDS[index % len(KINDS)],
                tags=[] if nullable_tail else (["AI", "ML"] if number == 1 else [f"tag{number:02d}"]),
                required_skills=[] if nullable_tail else (["Python"] if number == 1 else [f"skill{number:02d}"]),
                difficulty=None if nullable_tail else DIFFICULTIES[index % len(DIFFICULTIES)],
                start_date=None if nullable_tail else date(year, month, 10),
                end_date=None if nullable_tail else date(year, month, 12),
                registration_deadline=(
                    None if nullable_tail else (
                        datetime(2027, 1, 5, 12, 0, tzinfo=timezone.utc)
                        if number == 1 else datetime(year, month, 1, tzinfo=timezone.utc)
                    )
                ),
                timezone="UTC" if nullable_tail else ("Asia/Kolkata" if number == 1 else "UTC"),
                location="Legacy location string" if number == 1 else None,
                format="online" if nullable_tail or index % 3 == 1 else ("hybrid" if index % 3 == 2 else "offline"),
                venue=None if nullable_tail or number == 1 else None,
                address=None,
                city=None if nullable_tail else CITIES[index % len(CITIES)],
                state="Maharashtra" if number == 1 else None,
                country="India" if number == 1 else None,
                pincode=None,
                prize_pool=None if nullable_tail else ("$1,000" if number == 1 else None),
                organizer=None if nullable_tail else ("Alpha Org" if number == 1 else f"Organizer {number:02d}"),
                organizer_url=None if nullable_tail else ("https://example.com/org/alpha" if number == 1 else None),
                registration_url=None if nullable_tail else (
                    "https://example.com/register/alpha" if number == 1 else None
                ),
                source_url=None if nullable_tail else (
                    "https://example.com/source/alpha" if number == 1 else None
                ),
                cover_image_url=None,
                legacy_status="upcoming",
                status="published",
                published_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
                last_verified_at=datetime(2026, 12, 2, tzinfo=timezone.utc) if number == 1 else None,
            )
        )
        if number == 1:
            rows[-1].venue = "Alpha Hall"
            rows[-1].format = "offline"

    base_year, base_month = 2028, 4
    rows.append(Event(
        id=CANCELLED_ID, title="E2E Cancelled Event", description="Cancelled event fixture.",
        category="Hackathon", event_type="hackathon", city="Pune", difficulty="beginner",
        start_date=date(base_year, base_month, 10), end_date=date(base_year, base_month, 12),
        timezone="UTC", format="offline", legacy_status="cancelled", status="cancelled",
        tags=[], required_skills=[],
    ))
    rows.append(Event(
        id=COMPLETED_ID, title="E2E Completed Event", description="Completed event fixture.",
        category="Hackathon", event_type="hackathon", city="Pune", difficulty="beginner",
        start_date=date(base_year, base_month + 1, 10), end_date=date(base_year, base_month + 1, 12),
        timezone="UTC", format="offline", legacy_status="completed", status="completed",
        tags=[], required_skills=[],
    ))
    rows.append(Event(
        id=DRAFT_ID, title="E2E Hidden Draft Event", description="Must never appear publicly.",
        category="Hackathon", event_type="hackathon", city="Pune", difficulty="advanced",
        start_date=date(2027, 1, 10), end_date=date(2027, 1, 12),
        timezone="UTC", format="offline", legacy_status="draft", status="draft",
        tags=[], required_skills=[],
    ))
    return rows


async def main() -> None:
    engine = create_async_engine(DATABASE_URL)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    async with session_factory() as session:
        for event in build_events():
            await session.merge(event)
        await session.commit()
    await engine.dispose()
    print(f"Seeded {len(build_events())} deterministic E2E events.")


if __name__ == "__main__":
    asyncio.run(main())
