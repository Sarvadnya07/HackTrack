"""Unit tests for Workstream A: source catalog, ICS parsing, JSON-LD @graph, and location normalization."""

import asyncio
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipelines.normalization.location_normalizer import (
    MAHARASHTRA_CITIES,
    normalize_location,
)
from scrapers.common.base_scraper import RawEvent
from scrapers.registry import (
    SCRAPER_REGISTRY,
    SOURCE_CATALOG,
    SourceMetadata,
    get_scraper,
    get_source_metadata,
    list_source_catalog,
    list_sources,
)
from scrapers.sources.ics_scraper import IcsFeedScraper, parse_ics_events
from scrapers.sources.pune_college_scraper import (
    compute_extraction_confidence,
    parse_json_ld_events,
)


def test_source_catalog_policy_metadata_and_unstop_guard():
    catalog = list_source_catalog()
    names = {m.name for m in catalog}
    assert {"devpost", "townscript", "pune_college", "ics_feed", "unstop"}.issubset(names)

    unstop = get_source_metadata("unstop")
    assert unstop.policy_status == "requires_permission"
    assert unstop.enabled_by_default is False
    assert "unstop" not in SCRAPER_REGISTRY
    assert "unstop" not in list_sources()

    assert get_source_metadata("kaggle").policy_status == "approved"
    assert get_source_metadata("kaggle").enabled_by_default is True
    assert get_source_metadata("devpost").policy_status == "blocked"
    assert get_source_metadata("devpost").enabled_by_default is False
    assert get_source_metadata("townscript").policy_status == "requires_permission"
    assert get_source_metadata("townscript").enabled_by_default is False
    assert get_source_metadata("ics_feed").policy_status == "opt_in"
    assert get_source_metadata("pune_college").policy_status == "opt_in"
    assert isinstance(get_scraper("ics_feed"), IcsFeedScraper)
    assert "ics_feed" in SOURCE_CATALOG

    with pytest.raises(ValueError, match="Invalid policy_status"):
        SourceMetadata(
            name="bad",
            label="Bad",
            source_type="api",
            policy_status="unknown",  # type: ignore[arg-type]
            enabled_by_default=False,
            freshness_sla_hours=24,
            access_notes="",
            region="global",
        )


def test_parse_ics_events_unfolding_escapes_and_timezones():
    ics_text = (
        "BEGIN:VCALENDAR\r\n"
        "VERSION:2.0\r\n"
        "BEGIN:VEVENT\r\n"
        "SUMMARY:Pune AI Hackathon \r\n"
        " 2027\r\n"
        "DESCRIPTION:Build tools\\, share code\\; win prizes!\\nLine two\\\\end\r\n"
        "DTSTART:20270310T043000Z\r\n"
        "DTEND:20270312T123000Z\r\n"
        "LOCATION:COEP Auditorium\\, Shivajinagar\\, Pune\r\n"
        "URL:https://example.org/pune-ai-2027\r\n"
        "ORGANIZER;CN=\"COEP Tech Club\":mailto:events@example.org\r\n"
        "END:VEVENT\r\n"
        "BEGIN:VEVENT\r\n"
        "SUMMARY:VIT Data Sprint\r\n"
        "DTSTART;VALUE=DATE:20270405\r\n"
        "DTEND;VALUE=DATE:20270407\r\n"
        "LOCATION:VIT Bibwewadi, Pune\r\n"
        "END:VEVENT\r\n"
        "BEGIN:VEVENT\r\n"
        "SUMMARY:IST Evening Meetup\r\n"
        "DTSTART;TZID=Asia/Kolkata:20270501T183000\r\n"
        "END:VEVENT\r\n"
        "BEGIN:VEVENT\r\n"
        "DESCRIPTION:Missing summary should be skipped\r\n"
        "DTSTART:20270601T100000Z\r\n"
        "END:VEVENT\r\n"
        "BEGIN:VEVENT\r\n"
        "SUMMARY:Bad Date Event\r\n"
        "DTSTART:20270230\r\n"
        "END:VEVENT\r\n"
        "END:VCALENDAR\r\n"
    )
    events = parse_ics_events(ics_text, source_name="ics_feed", base_url="https://example.org/cal.ics")
    assert len(events) == 3

    e1 = events[0]
    assert e1.title == "Pune AI Hackathon 2027"
    assert e1.category == "Hackathon"
    assert e1.event_type == "hackathon"
    assert e1.description == "Build tools, share code; win prizes! Line two\\end"
    assert e1.start_date == "2027-03-10T04:30:00Z"
    assert e1.end_date == "2027-03-12T12:30:00Z"
    assert e1.location == "COEP Auditorium, Shivajinagar, Pune"
    assert e1.source_url == "https://example.org/pune-ai-2027"
    assert e1.organizer == "COEP Tech Club"

    e2 = events[1]
    assert e2.title == "VIT Data Sprint"
    assert e2.start_date == "2027-04-05"
    assert e2.end_date == "2027-04-06"  # exclusive RFC 5545 DATE DTEND adjusted
    assert e2.source_url == "https://example.org/cal.ics"

    e3 = events[2]
    assert e3.start_date == "2027-05-01T18:30:00+05:30"


def test_parse_ics_empty_input():
    assert parse_ics_events("") == []
    assert parse_ics_events("   \r\n  ") == []


def test_ics_scraper_rejects_private_and_loopback_urls(caplog, monkeypatch):
    import logging

    scraper_logger = logging.getLogger("hacktrack.scrapers.ics")
    parent_logger = logging.getLogger("hacktrack")
    monkeypatch.setattr(scraper_logger, "disabled", False)
    monkeypatch.setattr(scraper_logger, "propagate", True)
    monkeypatch.setattr(parent_logger, "disabled", False)
    monkeypatch.setattr(parent_logger, "propagate", True)
    scraper = IcsFeedScraper(
        feed_urls=[
            "http://127.0.0.1/events.ics",
            "http://localhost:8080/cal.ics",
            "http://192.168.1.10/private.ics",
            "file:///etc/passwd",
        ]
    )
    with caplog.at_level("WARNING", logger="hacktrack.scrapers.ics"):
        events = asyncio.run(scraper.fetch_events(limit=10))
    assert events == []
    assert sum("rejected unsafe URL" in rec.message for rec in caplog.records) == 4


def test_json_ld_graph_parsing_and_confidence():
    html = """
    <html><head>
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        {"@type": "Organization", "name": "Fergusson College"},
        {
          "@type": "Event",
          "name": "Fergusson Robotics Hackathon",
          "url": "https://fc.example.edu/robotics",
          "description": "<p>24-hour hardware &amp; AI build.</p>",
          "startDate": "2027-08-20T09:00:00+05:30",
          "endDate": "2027-08-21T09:00:00+05:30",
          "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
          "location": {
            "@type": "Place",
            "name": "Main Auditorium",
            "address": {
              "@type": "PostalAddress",
              "streetAddress": "FC Road",
              "addressLocality": "Pune",
              "addressRegion": "Maharashtra",
              "postalCode": "411004"
            }
          },
          "organizer": {
            "@type": "Organization",
            "name": "FC Tech Society",
            "url": "https://fc.example.edu/tech"
          }
        }
      ]
    }
    </script>
    <script type="application/ld+json">{broken json</script>
    </head></html>
    """
    events = parse_json_ld_events(html, base_url="https://fc.example.edu/events")
    assert len(events) == 1
    ev = events[0]
    assert ev.title == "Fergusson Robotics Hackathon"
    assert ev.organizer == "FC Tech Society"
    assert ev.organizer_url == "https://fc.example.edu/tech"
    assert ev.pincode == "411004"
    assert compute_extraction_confidence(ev) == 1.0

    sparse = RawEvent(source_platform="pune_college", title="Minimal Event")
    assert compute_extraction_confidence(sparse) == 0.20

    empty = RawEvent(source_platform="pune_college", title="")
    assert compute_extraction_confidence(empty) == 0.0


def test_location_normalization_extended_pune_and_maharashtra():
    vit = normalize_location(location="VIT Bibwewadi Auditorium")
    assert vit.city == "Pune"
    assert vit.area == "Bibwewadi"
    assert vit.pincode == "411037"
    assert vit.college_name == "Vishwakarma Institute of Technology"
    assert not hasattr(vit, "latitude")

    fc = normalize_location(location="Fergusson College Campus")
    assert fc.city == "Pune"
    assert fc.area == "Shivajinagar"
    assert fc.pincode == "411004"
    assert fc.college_name == "Fergusson College"

    iiit = normalize_location(location="IIIT Pune")
    assert iiit.city == "Pune"
    assert iiit.college_name == "Indian Institute of Information Technology Pune"

    sinhgad = normalize_location(location="Sinhgad College")
    assert sinhgad.city == "Pune"
    assert sinhgad.college_name == "Sinhgad College of Engineering"

    for area, expected_area in [
        ("Karve Nagar", "Karve Nagar"),
        ("Akurdi", "Akurdi"),
        ("Ganeshkhind", "Ganeshkhind"),
        ("Lavale", "Lavale"),
    ]:
        loc = normalize_location(location=f"Tech Hub, {area}")
        assert loc.city == "Pune"
        assert loc.area == expected_area
        assert loc.state == "Maharashtra"
        assert loc.country == "India"
        assert not hasattr(loc, "latitude")

    assert "mumbai" in MAHARASHTRA_CITIES
    navi = normalize_location(location="DY Patil Stadium, Navi Mumbai")
    assert navi.city == "Navi Mumbai"
    assert navi.state == "Maharashtra"
    assert navi.country == "India"

    sambhaji = normalize_location(location="Aurangabad Engineering Summit")
    assert sambhaji.city == "Chhatrapati Sambhajinagar"
    assert sambhaji.state == "Maharashtra"
    assert sambhaji.country == "India"

    for city_key in ("mumbai", "thane", "nashik", "nagpur", "kolhapur", "solapur", "satara", "amravati"):
        res = normalize_location(location=f"Convention Center, {city_key.title()}")
        assert res.city == MAHARASHTRA_CITIES[city_key]
        assert res.state == "Maharashtra"
        assert res.country == "India"
        assert not hasattr(res, "latitude")


def test_ingest_devpost_job_enforces_blocked_policy(monkeypatch):
    from app.workers import jobs
    import scrapers.registry as registry

    called = False

    def _should_not_be_called(name: str):
        nonlocal called
        called = True
        raise AssertionError(f"get_scraper({name!r}) must not be called for blocked source")

    monkeypatch.setattr(registry, "get_scraper", _should_not_be_called)
    result = asyncio.run(jobs.ingest_devpost_job(db=None))  # type: ignore[arg-type]
    assert called is False
    assert result["source"] == "devpost"
    assert result["status"] == "blocked_by_policy:blocked"
    assert result["total_input"] == 0
    assert result["inserted"] == 0
