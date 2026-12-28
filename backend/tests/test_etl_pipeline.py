"""Tests for Workstream A: ETL cleaning, normalization, deduplication, and Devpost parsing."""

import os
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from app.database.base import Base  # noqa: E402
from app.models.event import Event  # noqa: E402
from pipelines.cleaning.html_cleaner import clean_html, normalize_text  # noqa: E402
from pipelines.deduplication.event_similarity import are_duplicate_events  # noqa: E402
from pipelines.deduplication.merge_engine import deduplicate_events  # noqa: E402
from pipelines.normalization.currency_normalizer import normalize_prize_pool  # noqa: E402
from pipelines.normalization.date_normalizer import parse_date, parse_datetime_utc  # noqa: E402
from pipelines.normalization.location_normalizer import normalize_location  # noqa: E402
from pipelines.storage.postgres_writer import upsert_events  # noqa: E402
from scrapers.sources.devpost_scraper import normalize_raw_event, parse_devpost_payload  # noqa: E402

TEST_DATABASE_URL = os.environ.get("HACKTRACK_TEST_DATABASE_URL")


def test_html_cleaner_and_normalize_text():
    raw = "<script>alert(1)</script><p>Hello&nbsp;<b>Pune</b><br/>Hackers!</p>"
    assert clean_html(raw) == "Hello Pune\nHackers!"
    assert normalize_text("  COEP   AI\nSummit  ", max_length=12) == "COEP AI Summ"
    assert clean_html("   ") is None


def test_date_normalization():
    assert parse_date("2027-01-15") == date(2027, 1, 15)
    assert parse_date("15/01/2027") == date(2027, 1, 15)
    assert parse_date("22nd Jan 2027") == date(2027, 1, 22)
    assert parse_date("not-a-date") is None
    assert parse_date("2027-02-30") is None
    dt = parse_datetime_utc("2027-01-15T10:00:00+05:30")
    assert dt is not None and dt.tzinfo is not None and dt.hour == 4 and dt.minute == 30


def test_currency_normalization_without_fake_fx():
    inr = normalize_prize_pool("₹50,000 in prizes")
    assert inr.amount_inr == 50000 and inr.amount_usd is None and inr.display == "INR 50,000"
    lakh = normalize_prize_pool("1.5 Lakh INR")
    assert lakh.amount_inr == 150000 and lakh.amount_usd is None
    usd = normalize_prize_pool("$10k")
    assert usd.amount_usd == 10000 and usd.amount_inr is None
    assert normalize_prize_pool("").display is None


def test_location_normalization_pune_no_fake_coordinates():
    loc = normalize_location(location="COEP Auditorium, Pune")
    assert loc.city == "Pune"
    assert loc.state == "Maharashtra"
    assert loc.country == "India"
    assert loc.area == "Shivajinagar"
    assert loc.pincode == "411005"
    assert loc.college_name == "COEP Technological University"
    assert loc.event_format == "offline"
    assert not hasattr(loc, "latitude")

    online = normalize_location(location="Online")
    assert online.event_format == "online"
    assert online.city is None


def test_deduplication_and_merge_preserves_provenance():
    a = {
        "source_platform": "devpost",
        "title": "Pune AI Buildathon 2027",
        "organizer": "COEP CSI",
        "start_date": date(2027, 3, 10),
        "description": "Short.",
        "tags": ["AI"],
        "source_url": "https://devpost.com/pune-ai",
    }
    b = {
        "source_platform": "townscript",
        "title": "Pune AI Buildathon 2027!",
        "organizer": "COEP CSI Chapter",
        "start_date": date(2027, 3, 10),
        "description": "Much longer description with full schedule and prize details.",
        "tags": ["ai", "Python"],
        "city": "Pune",
    }
    assert are_duplicate_events(a, b) is True
    merged = deduplicate_events([a, b])
    assert len(merged) == 1
    assert merged[0]["city"] == "Pune"
    assert merged[0]["description"].startswith("Much longer")
    assert merged[0]["tags"] == ["AI", "Python"]
    assert merged[0]["sources"] == ["devpost", "townscript"]


def test_devpost_fixture_parsing():
    payload = {
        "hackathons": [
            {
                "title": "Pune <b>Civic</b> Hack",
                "tagline": "Build civic apps for Pune",
                "organization_name": "CivicLab",
                "displayed_location": {"location": "Hinjewadi, Pune"},
                "prize_amount": "₹1 Lakh",
                "submission_period_dates": "2027-04-01 - 2027-04-03",
                "themes": [{"name": "AI"}, {"name": "Civic"}],
                "url": "https://devpost.com/software/pune-civic-hack",
            },
            {"title": ""},  # malformed entry must be skipped
        ]
    }
    raw_events = parse_devpost_payload(payload)
    assert len(raw_events) == 1
    normalized = normalize_raw_event(raw_events[0])
    assert normalized["title"] == "Pune Civic Hack"
    assert normalized["city"] == "Pune"
    assert normalized["pincode"] == "411057"
    assert normalized["prize_pool"] == "INR 100,000"
    assert normalized["start_date"] == date(2027, 4, 1)
    assert normalized["end_date"] == date(2027, 4, 3)


@pytest.mark.skipif(not TEST_DATABASE_URL, reason="isolated HACKTRACK_TEST_DATABASE_URL is not configured")
def test_postgres_upsert_idempotent_and_isolates_malformed_records():
    import asyncio

    parsed = urlparse(TEST_DATABASE_URL)
    if parsed.hostname not in {"127.0.0.1", "localhost"} or parsed.port != 55432:
        raise RuntimeError("Refusing non-isolated DB URL")

    async def run():
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        maker = async_sessionmaker(engine, expire_on_commit=False)

        records = [
            {
                "title": "ETL Isolated Test Hackathon",
                "category": "Hackathon",
                "event_type": "hackathon",
                "start_date": date(2027, 5, 10),
                "end_date": date(2027, 5, 12),
                "city": "Pune",
                "format": "offline",
                "source_url": "https://example.test/etl-hack-1",
                "tags": ["AI"],
            },
            {
                "title": "Malformed Date Order Event",
                "category": "Workshop",
                "start_date": date(2027, 5, 12),
                "end_date": date(2027, 5, 10),
                "format": "online",
            },
        ]

        async with maker() as db:
            first = await upsert_events(db, records)
            assert first.inserted == 1
            assert first.failed == 1

            # Re-ingest same valid event with extra tag — must update, not duplicate.
            records[0]["tags"] = ["AI", "Python"]
            second = await upsert_events(db, [records[0]])
            assert second.inserted == 0
            assert second.updated == 1

            rows = (
                await db.execute(select(Event).where(Event.source_url == "https://example.test/etl-hack-1"))
            ).scalars().all()
            assert len(rows) == 1
            assert set(rows[0].tags) == {"AI", "Python"}

            # Cleanup test row
            await db.delete(rows[0])
            await db.commit()
        await engine.dispose()

    asyncio.run(run())
