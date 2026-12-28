"""Official Kaggle Competitions API adapter (requires KAGGLE_USERNAME and KAGGLE_KEY)."""

from __future__ import annotations

import asyncio
import logging
import os
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime

import httpx

from pipelines.cleaning.html_cleaner import clean_html, normalize_text
from scrapers.common.base_scraper import BaseScraper, RawEvent, validate_public_http_url

KAGGLE_COMPETITIONS_API_URL = "https://www.kaggle.com/api/v1/competitions/list"
logger = logging.getLogger("hacktrack.scrapers.kaggle")


def _extract_raw_items(payload: list | dict) -> list | None:
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        items = payload.get("competitions")
        return items if isinstance(items, list) else None
    return None


def _parse_retry_after(header_value: str | None, *, default: float, max_wait: float) -> float:
    """Parse HTTP Retry-After header (seconds or HTTP-date), clamped to [0, max_wait]."""
    if not header_value:
        return min(max(default, 0.0), max_wait)
    raw = header_value.strip()
    if not raw:
        return min(max(default, 0.0), max_wait)
    try:
        seconds = float(raw)
        return min(max(seconds, 0.0), max_wait)
    except ValueError:
        pass
    try:
        target = parsedate_to_datetime(raw)
        if target.tzinfo is None:
            target = target.replace(tzinfo=UTC)
        delta = (target - datetime.now(UTC)).total_seconds()
        return min(max(delta, 0.0), max_wait)
    except (TypeError, ValueError, OverflowError):
        return min(max(default, 0.0), max_wait)


def parse_kaggle_payload(payload: list | dict) -> list[RawEvent]:
    """Parse Kaggle competitions API JSON response into RawEvent records."""
    items = _extract_raw_items(payload)
    if items is None:
        return []

    events: list[RawEvent] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        raw_title = item.get("title")
        if not isinstance(raw_title, str):
            continue
        title = normalize_text(raw_title, max_length=512)
        if not title:
            continue

        raw_url = item.get("url")
        url = normalize_text(raw_url) if isinstance(raw_url, str) else None
        raw_ref = item.get("ref")
        if not url and isinstance(raw_ref, str) and raw_ref.strip():
            url = f"https://www.kaggle.com/competitions/{raw_ref.strip()}"

        tags_raw = item.get("tags")
        tags = (
            [
                t.get("name").strip()
                for t in tags_raw
                if isinstance(t, dict) and isinstance(t.get("name"), str) and t.get("name").strip()
            ]
            if isinstance(tags_raw, list)
            else []
        )

        raw_reward = item.get("reward")
        reward = normalize_text(raw_reward) if isinstance(raw_reward, str) else None
        raw_desc = item.get("description")
        description = clean_html(raw_desc) if isinstance(raw_desc, str) else None
        raw_org = item.get("organizationName")
        organizer = normalize_text(raw_org) if isinstance(raw_org, str) else None
        start_date = item.get("enabledDate") if isinstance(item.get("enabledDate"), str) else None
        deadline = item.get("deadline") if isinstance(item.get("deadline"), str) else None

        events.append(
            RawEvent(
                source_platform="kaggle",
                title=title,
                source_url=url,
                description=description,
                organizer=organizer or "Kaggle",
                category="Competition",
                event_type="competition",
                start_date=start_date,
                end_date=deadline,
                registration_deadline=deadline,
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
    max_retry_after_seconds: float = 10.0
    backoff_base_seconds: float = 0.25

    def __init__(
        self,
        *,
        username: str | None = None,
        api_key: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        super().__init__()
        self.username = username
        self.api_key = api_key
        self.transport = transport

    def _resolve_credentials(self) -> tuple[str, str]:
        username = (self.username if self.username is not None else os.environ.get("KAGGLE_USERNAME", "")).strip()
        api_key = (self.api_key if self.api_key is not None else os.environ.get("KAGGLE_KEY", "")).strip()
        return username, api_key

    async def _fetch_page(self, client: httpx.AsyncClient, *, page: int) -> list | dict | None:
        last_error: Exception | None = None
        for attempt in range(self.max_retries + 1):
            await self._respect_rate_limit()
            try:
                resp = await client.get(
                    KAGGLE_COMPETITIONS_API_URL,
                    params={"sortBy": "latestDeadline", "page": page},
                )
            except httpx.TimeoutException as exc:
                last_error = exc
                backoff = self.backoff_base_seconds * (2**attempt)
                logger.warning(
                    "Scraper %s page %d attempt %d timed out; retrying in %.2fs",
                    self.source_name,
                    page,
                    attempt + 1,
                    backoff,
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(backoff)
                    continue
                raise

            if resp.status_code == 429:
                default_wait = self.backoff_base_seconds * (2**attempt)
                wait = _parse_retry_after(
                    resp.headers.get("Retry-After"),
                    default=default_wait,
                    max_wait=self.max_retry_after_seconds,
                )
                logger.warning(
                    "Scraper %s page %d attempt %d hit HTTP 429; waiting %.2fs before retry",
                    self.source_name,
                    page,
                    attempt + 1,
                    wait,
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(wait)
                    continue
                resp.raise_for_status()

            if 500 <= resp.status_code < 600:
                backoff = self.backoff_base_seconds * (2**attempt)
                logger.warning(
                    "Scraper %s page %d attempt %d hit HTTP %d; retrying in %.2fs",
                    self.source_name,
                    page,
                    attempt + 1,
                    resp.status_code,
                    backoff,
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(backoff)
                    continue
                resp.raise_for_status()

            resp.raise_for_status()
            try:
                return resp.json()
            except ValueError:
                logger.warning(
                    "Scraper %s page %d returned invalid JSON payload",
                    self.source_name,
                    page,
                )
                return None

        raise RuntimeError(f"Failed to fetch Kaggle page {page} after {self.max_retries + 1} attempts") from last_error

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        if limit <= 0:
            return []
        username, api_key = self._resolve_credentials()
        if not username or not api_key:
            logger.info("Scraper %s skipped: missing Kaggle API credentials", self.source_name)
            return []

        validate_public_http_url(KAGGLE_COMPETITIONS_API_URL, resolve_dns=False)

        collected: list[RawEvent] = []
        max_pages = max(1, limit)
        async with httpx.AsyncClient(
            timeout=self.timeout_seconds,
            auth=(username, api_key),
            headers={"User-Agent": self.user_agent, "Accept": "application/json"},
            trust_env=False,
            transport=self.transport,
        ) as client:
            for page in range(1, max_pages + 1):
                if len(collected) >= limit:
                    break
                payload = await self._fetch_page(client, page=page)
                if payload is None:
                    break
                raw_items = _extract_raw_items(payload)
                if not raw_items:
                    break
                collected.extend(parse_kaggle_payload(raw_items))
        return collected[:limit]
