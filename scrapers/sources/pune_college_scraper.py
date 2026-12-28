"""Generic JSON-LD (`schema.org/Event`) parser for public Pune college event pages."""

from __future__ import annotations

import json
import logging
import re

import httpx

from pipelines.cleaning.html_cleaner import clean_html, normalize_text
from scrapers.common.base_scraper import BaseScraper, RawEvent

logger = logging.getLogger("hacktrack.scrapers.pune_college")

_JSON_LD_RE = re.compile(
    r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
    re.IGNORECASE | re.DOTALL,
)


def compute_extraction_confidence(raw: RawEvent) -> float:
    """Estimate extraction completeness in [0.0, 1.0] from populated key fields."""
    score = 0.0
    if raw.title and raw.title.strip():
        score += 0.20
    if raw.start_date and str(raw.start_date).strip():
        score += 0.20
    if raw.source_url and raw.source_url.strip():
        score += 0.20
    if any(
        val and str(val).strip()
        for val in (raw.location, raw.venue, raw.city, raw.format)
    ):
        score += 0.15
    if raw.description and raw.description.strip():
        score += 0.15
    if raw.organizer and raw.organizer.strip():
        score += 0.10
    return round(min(max(score, 0.0), 1.0), 2)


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
        except json.JSONDecodeError as exc:
            logger.warning("Skipping invalid JSON-LD block for %s: %s", source_name, type(exc).__name__)
            continue
        if isinstance(data, list):
            candidates = data
        elif isinstance(data, dict):
            graph = data.get("@graph")
            candidates = graph if isinstance(graph, list) else [data]
        else:
            candidates = []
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
            raw_loc = obj.get("location")
            loc = raw_loc if isinstance(raw_loc, dict) else {}
            raw_addr = loc.get("address")
            addr = raw_addr if isinstance(raw_addr, dict) else {}
            addr_text = raw_addr if isinstance(raw_addr, str) else None
            raw_org = obj.get("organizer")
            organizer = raw_org if isinstance(raw_org, dict) else {}
            organizer_name = organizer.get("name") if organizer else (raw_org if isinstance(raw_org, str) else None)
            url = normalize_text(obj.get("url")) or base_url
            mode = str(obj.get("eventAttendanceMode") or "").lower()
            event_format = "online" if "online" in mode else "hybrid" if "mixed" in mode else "offline"
            events.append(
                RawEvent(
                    source_platform=source_name,
                    title=title,
                    source_url=url,
                    description=clean_html(obj.get("description")),
                    organizer=normalize_text(organizer_name),
                    organizer_url=normalize_text(organizer.get("url")),
                    category="Hackathon" if "hackathon" in title.lower() else "College Event",
                    event_type="hackathon" if "hackathon" in title.lower() else "meetup",
                    start_date=obj.get("startDate"),
                    end_date=obj.get("endDate"),
                    venue=normalize_text(loc.get("name")),
                    location=normalize_text(addr.get("streetAddress") or addr_text or loc.get("name")),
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
                    logger.warning("Scraper %s blocked by robots.txt for %s", self.source_name, url)
                    continue
                await self._respect_rate_limit()
                try:
                    resp = await client.get(url)
                    resp.raise_for_status()
                    collected.extend(parse_json_ld_events(resp.text, source_name=self.source_name, base_url=url))
                except Exception as exc:  # noqa: BLE001 - isolate failing college source
                    logger.warning(
                        "Scraper %s failed to fetch or parse %s: %s",
                        self.source_name,
                        url,
                        type(exc).__name__,
                    )
                    continue
        return collected[:limit]
