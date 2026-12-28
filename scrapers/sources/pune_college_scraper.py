"""Generic JSON-LD (`schema.org/Event`) parser for public Pune college event pages."""

from __future__ import annotations

import json
import re

import httpx

from pipelines.cleaning.html_cleaner import clean_html, normalize_text
from scrapers.common.base_scraper import BaseScraper, RawEvent

_JSON_LD_RE = re.compile(
    r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
    re.IGNORECASE | re.DOTALL,
)


def parse_json_ld_events(html: str, *, source_name: str = "pune_college", base_url: str | None = None) -> list[RawEvent]:
    """Extract schema.org Event objects from public college HTML pages."""
    if not html:
        return []

    events: list[RawEvent] = []
    for match in _JSON_LD_RE.finditer(html):
        raw_json = match.group(1).strip()
        if not raw_json:
            continue
        try:
            data = json.loads(raw_json)
        except json.JSONDecodeError:
            continue
        candidates = data if isinstance(data, list) else data.get("@graph", [data]) if isinstance(data, dict) else []
        for obj in candidates:
            if not isinstance(obj, dict):
                continue
            obj_type = obj.get("@type")
            is_event = obj_type == "Event" or (isinstance(obj_type, list) and "Event" in obj_type)
            if not is_event:
                continue
            title = normalize_text(obj.get("name"), max_length=512)
            if not title:
                continue
            loc = obj.get("location") if isinstance(obj.get("location"), dict) else {}
            addr = loc.get("address") if isinstance(loc.get("address"), dict) else {}
            organizer = obj.get("organizer") if isinstance(obj.get("organizer"), dict) else {}
            url = normalize_text(obj.get("url")) or base_url
            mode = str(obj.get("eventAttendanceMode") or "").lower()
            event_format = "online" if "online" in mode else "hybrid" if "mixed" in mode else "offline"
            events.append(
                RawEvent(
                    source_platform=source_name,
                    title=title,
                    source_url=url,
                    description=clean_html(obj.get("description")),
                    organizer=normalize_text(organizer.get("name")),
                    organizer_url=normalize_text(organizer.get("url")),
                    category="Hackathon" if "hackathon" in title.lower() else "College Event",
                    event_type="hackathon" if "hackathon" in title.lower() else "meetup",
                    start_date=obj.get("startDate"),
                    end_date=obj.get("endDate"),
                    venue=normalize_text(loc.get("name")),
                    location=normalize_text(addr.get("streetAddress") or loc.get("name")),
                    city=normalize_text(addr.get("addressLocality")) or "Pune",
                    state=normalize_text(addr.get("addressRegion")) or "Maharashtra",
                    country="India",
                    pincode=normalize_text(addr.get("postalCode")),
                    format=event_format,
                    registration_url=url,
                )
            )
    return events


class PuneCollegeJsonLdScraper(BaseScraper):
    """Configurable adapter for permitted public Pune college calendar URLs."""

    source_name = "pune_college"

    def __init__(self, page_urls: list[str] | None = None) -> None:
        super().__init__()
        self.page_urls = list(page_urls or [])

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        if not self.page_urls:
            return []
        collected: list[RawEvent] = []
        headers = {"User-Agent": self.user_agent, "Accept": "text/html"}
        async with httpx.AsyncClient(timeout=self.timeout_seconds, headers=headers, follow_redirects=True) as client:
            for url in self.page_urls:
                if len(collected) >= limit:
                    break
                if not await self._is_allowed_by_robots(client, url):
                    continue
                await self._respect_rate_limit()
                try:
                    resp = await client.get(url)
                    resp.raise_for_status()
                    collected.extend(parse_json_ld_events(resp.text, source_name=self.source_name, base_url=url))
                except Exception:  # noqa: BLE001 - isolate failing college source
                    continue
        return collected[:limit]
