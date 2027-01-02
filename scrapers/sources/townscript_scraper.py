"""Townscript public event listing parser and adapter for Pune tech events."""

from __future__ import annotations

from pipelines.cleaning.html_cleaner import clean_html, normalize_text
from scrapers.common.base_scraper import BaseScraper, RawEvent

TOWNSCRIPT_SEARCH_URL = "https://www.townscript.com/api/event/get-event-list"


def parse_townscript_payload(payload: dict | list) -> list[RawEvent]:
    """Parse a Townscript JSON event list payload into RawEvent records."""
    items = payload if isinstance(payload, list) else payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return []

    events: list[RawEvent] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = normalize_text(item.get("eventName") or item.get("name"), max_length=512)
        if not title:
            continue
        city = normalize_text(item.get("city"))
        venue = normalize_text(item.get("address") or item.get("venue"))
        slug = normalize_text(item.get("shortname") or item.get("url"))
        source_url = (
            slug if slug and slug.startswith("http") else f"https://www.townscript.com/e/{slug}" if slug else None
        )
        raw_tags = item.get("tags") or item.get("categories") or []
        tags = [str(t).strip() for t in raw_tags if isinstance(t, str) and t.strip()]
        raw_price = item.get("prizePool") or item.get("prize_pool")
        category = normalize_text(item.get("category")) or "Workshop"
        event_type = "hackathon" if "hackathon" in title.lower() else "workshop"

        events.append(
            RawEvent(
                source_platform="townscript",
                title=title,
                source_url=source_url,
                description=clean_html(item.get("description") or item.get("shortDescription")),
                organizer=normalize_text(item.get("organizerName") or item.get("organizer")),
                category=category,
                event_type=event_type,
                start_date=item.get("startTime") or item.get("startDate"),
                end_date=item.get("endTime") or item.get("endDate"),
                location=venue or city,
                venue=venue,
                city=city or "Pune",
                state="Maharashtra" if (city or "Pune").lower() == "pune" else None,
                country="India",
                format="online" if item.get("isOnline") else "offline",
                prize_pool=str(raw_price) if raw_price else None,
                tags=tags,
                registration_url=source_url,
                cover_image_url=normalize_text(item.get("eventImage") or item.get("bannerUrl")),
            )
        )
    return events


class TownscriptScraper(BaseScraper):
    source_name = "townscript"

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        payload = await self.fetch_json(
            TOWNSCRIPT_SEARCH_URL,
            params={"city": "Pune", "category": "Technology", "pageSize": min(limit, 50)},
        )
        return parse_townscript_payload(payload)[:limit]
