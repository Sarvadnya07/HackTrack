"""Official Kaggle Competitions API adapter (requires KAGGLE_USERNAME and KAGGLE_KEY)."""

from __future__ import annotations

import os

import httpx

from pipelines.cleaning.html_cleaner import clean_html, normalize_text
from scrapers.common.base_scraper import BaseScraper, RawEvent

KAGGLE_COMPETITIONS_API_URL = "https://www.kaggle.com/api/v1/competitions/list"


def parse_kaggle_payload(payload: list | dict) -> list[RawEvent]:
    """Parse Kaggle competitions API JSON response into RawEvent records."""
    items = payload if isinstance(payload, list) else payload.get("competitions") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return []

    events: list[RawEvent] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = normalize_text(item.get("title"), max_length=512)
        if not title:
            continue
        url = normalize_text(item.get("url"))
        if not url and item.get("ref"):
            url = f"https://www.kaggle.com/competitions/{item['ref']}"
        tags_raw = item.get("tags") or []
        tags = [
            t.get("name").strip()
            for t in tags_raw
            if isinstance(t, dict) and isinstance(t.get("name"), str) and t.get("name").strip()
        ]
        reward = normalize_text(item.get("reward"))
        events.append(
            RawEvent(
                source_platform="kaggle",
                title=title,
                source_url=url,
                description=clean_html(item.get("description")),
                organizer=normalize_text(item.get("organizationName")) or "Kaggle",
                category="Competition",
                event_type="competition",
                start_date=item.get("enabledDate"),
                end_date=item.get("deadline"),
                registration_deadline=item.get("deadline"),
                location="Online",
                format="online",
                prize_pool=reward if reward and reward.lower() != "knowledge" else None,
                tags=tags,
                registration_url=url,
            )
        )
    return events


class KaggleScraper(BaseScraper):
    source_name = "kaggle"

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        username = os.environ.get("KAGGLE_USERNAME", "").strip()
        key = os.environ.get("KAGGLE_KEY", "").strip()
        if not username or not key:
            return []
        async with httpx.AsyncClient(
            timeout=self.timeout_seconds,
            auth=(username, key),
            headers={"User-Agent": self.user_agent, "Accept": "application/json"},
            trust_env=False,
        ) as client:
            resp = await client.get(KAGGLE_COMPETITIONS_API_URL, params={"sortBy": "latestDeadline"})
            resp.raise_for_status()
            return parse_kaggle_payload(resp.json())[:limit]
