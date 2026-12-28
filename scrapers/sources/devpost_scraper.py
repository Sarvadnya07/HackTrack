"""Devpost public hackathons JSON API scraper and fixture-testable parser."""

from __future__ import annotations

from pipelines.cleaning.html_cleaner import clean_html, normalize_text
from pipelines.normalization.currency_normalizer import normalize_prize_pool
from pipelines.normalization.date_normalizer import parse_date
from pipelines.normalization.location_normalizer import normalize_location
from scrapers.common.base_scraper import BaseScraper, RawEvent

DEVPOST_API_URL = "https://devpost.com/api/hackathons"


def parse_devpost_payload(payload: dict) -> list[RawEvent]:
    """Parse a Devpost `/api/hackathons` JSON payload into RawEvent records."""
    items = payload.get("hackathons") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return []

    events: list[RawEvent] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = normalize_text(item.get("title"), max_length=512)
        if not title:
            continue
        displayed_loc = item.get("displayed_location")
        loc_text = None
        if isinstance(displayed_loc, dict):
            loc_text = normalize_text(displayed_loc.get("location"))
        elif isinstance(displayed_loc, str):
            loc_text = normalize_text(displayed_loc)

        themes = item.get("themes") or []
        tags = [
            t.get("name").strip()
            for t in themes
            if isinstance(t, dict) and isinstance(t.get("name"), str) and t.get("name").strip()
        ]
        url = normalize_text(item.get("url"))
        prize_raw = normalize_text(item.get("prize_amount"))
        period = normalize_text(item.get("submission_period_dates"))
        start_raw = period.split(" - ")[0].strip() if period and " - " in period else period
        end_raw = period.split(" - ")[1].strip() if period and " - " in period else None

        events.append(
            RawEvent(
                source_platform="devpost",
                title=title,
                source_url=url,
                description=clean_html(item.get("tagline") or item.get("description")),
                organizer=normalize_text(item.get("organization_name")),
                category="Hackathon",
                event_type="hackathon",
                start_date=start_raw,
                end_date=end_raw,
                location=loc_text,
                prize_pool=prize_raw,
                tags=tags,
                registration_url=url,
                cover_image_url=normalize_text(item.get("thumbnail_url")),
            )
        )
    return events


def normalize_raw_event(raw: RawEvent) -> dict:
    """Transform a RawEvent into a canonical dict ready for `upsert_events()`."""
    loc = normalize_location(
        location=raw.location,
        venue=raw.venue,
        city=raw.city,
        state=raw.state,
        country=raw.country,
        pincode=raw.pincode,
        event_format=raw.format,
    )
    prize = normalize_prize_pool(raw.prize_pool)
    return {
        "source_platform": raw.source_platform,
        "title": normalize_text(raw.title, max_length=512),
        "description": clean_html(raw.description),
        "category": normalize_text(raw.category, max_length=100) or "Hackathon",
        "event_type": normalize_text(raw.event_type, max_length=100),
        "tags": [t.strip() for t in raw.tags if t and t.strip()],
        "required_skills": [s.strip() for s in raw.required_skills if s and s.strip()],
        "difficulty": raw.difficulty,
        "start_date": parse_date(raw.start_date),
        "end_date": parse_date(raw.end_date),
        "location": loc.venue,
        "venue": loc.venue,
        "city": loc.city,
        "state": loc.state,
        "country": loc.country,
        "pincode": loc.pincode,
        "format": loc.event_format,
        "prize_pool": prize.display,
        "organizer": normalize_text(raw.organizer or loc.college_name, max_length=255),
        "organizer_url": normalize_text(raw.organizer_url),
        "registration_url": normalize_text(raw.registration_url or raw.source_url),
        "source_url": normalize_text(raw.source_url),
        "cover_image_url": normalize_text(raw.cover_image_url),
    }


class DevpostScraper(BaseScraper):
    source_name = "devpost"

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        payload = await self.fetch_json(DEVPOST_API_URL, params={"per_page": min(limit, 50)})
        if not isinstance(payload, dict):
            return []
        return parse_devpost_payload(payload)[:limit]
