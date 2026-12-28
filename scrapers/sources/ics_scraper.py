"""Pure-stdlib RFC 5545 iCalendar (ICS) feed parser and scraper adapter."""

from __future__ import annotations

import logging
import os
import re
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx

from pipelines.cleaning.html_cleaner import normalize_text
from scrapers.common.base_scraper import BaseScraper, RawEvent, validate_public_http_url

logger = logging.getLogger("hacktrack.scrapers.ics")

# Minimal fallback offsets for common Indian/global TZIDs when OS tzdata is unavailable.
_FALLBACK_TZ_OFFSETS: dict[str, str] = {
    "asia/kolkata": "+05:30",
    "asia/calcutta": "+05:30",
    "ist": "+05:30",
    "utc": "Z",
    "etc/utc": "Z",
    "gmt": "Z",
    "etc/gmt": "Z",
}

_DATE_ONLY_RE = re.compile(r"^(\d{4})(\d{2})(\d{2})$")
_DATETIME_RE = re.compile(r"^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$")
_OFFSET_RE = re.compile(r"^(?:UTC|GMT)?([+-])(\d{2}):?(\d{2})$", re.IGNORECASE)
_CN_PARAM_RE = re.compile(r'CN=(?:"([^"]+)"|([^;:]+))', re.IGNORECASE)


def _unfold_ics_lines(ics_text: str) -> list[str]:
    """Unfold RFC 5545 continuation lines (lines starting with space or tab)."""
    normalized = ics_text.replace("\r\n", "\n").replace("\r", "\n")
    unfolded: list[str] = []
    for raw_line in normalized.split("\n"):
        if raw_line.startswith((" ", "\t")) and unfolded:
            unfolded[-1] += raw_line[1:]
        elif raw_line.strip():
            unfolded.append(raw_line)
    return unfolded


def _unescape_ics_text(value: str) -> str:
    """Unescape RFC 5545 TEXT property values."""
    out: list[str] = []
    i = 0
    length = len(value)
    while i < length:
        ch = value[i]
        if ch == "\\" and i + 1 < length:
            nxt = value[i + 1]
            if nxt in ("n", "N"):
                out.append("\n")
            elif nxt in (",", ";", "\\"):
                out.append(nxt)
            else:
                out.append(nxt)
            i += 2
        else:
            out.append(ch)
            i += 1
    return "".join(out)


def _parse_ics_property(line: str) -> tuple[str, dict[str, str], str] | None:
    """Split an ICS content line into (NAME, params, value)."""
    in_quotes = False
    colon_idx = -1
    for idx, ch in enumerate(line):
        if ch == '"':
            in_quotes = not in_quotes
        elif ch == ":" and not in_quotes:
            colon_idx = idx
            break
    if colon_idx <= 0:
        return None
    left = line[:colon_idx]
    value = line[colon_idx + 1 :]
    parts = left.split(";")
    name = parts[0].strip().upper()
    params: dict[str, str] = {}
    for part in parts[1:]:
        if "=" in part:
            k, v = part.split("=", 1)
            params[k.strip().upper()] = v.strip().strip('"')
    return name, params, value


def _tzid_to_offset(tzid: str, dt_naive: datetime) -> str | None:
    cleaned = tzid.strip()
    if not cleaned:
        return None
    lower = cleaned.lower()
    if lower in _FALLBACK_TZ_OFFSETS:
        return _FALLBACK_TZ_OFFSETS[lower]
    off_match = _OFFSET_RE.match(cleaned)
    if off_match:
        sign, hh, mm = off_match.groups()
        return f"{sign}{hh}:{mm}"
    try:
        tz = ZoneInfo(cleaned)
        offset = dt_naive.replace(tzinfo=tz).utcoffset()
        if offset is not None:
            total_seconds = int(offset.total_seconds())
            if total_seconds == 0:
                return "Z"
            sign = "+" if total_seconds >= 0 else "-"
            total_minutes = abs(total_seconds) // 60
            return f"{sign}{total_minutes // 60:02d}:{total_minutes % 60:02d}"
    except (ZoneInfoNotFoundError, ValueError):
        pass
    return None


def _parse_ics_datetime(value: str, params: dict[str, str]) -> str | None:
    """Parse an ICS DTSTART/DTEND value into an ISO-8601 date or datetime string."""
    raw = value.strip()
    if not raw:
        return None

    date_match = _DATE_ONLY_RE.match(raw)
    if date_match or params.get("VALUE", "").upper() == "DATE":
        if not date_match:
            return None
        year, month, day = (int(g) for g in date_match.groups())
        try:
            d = datetime(year, month, day)
        except ValueError:
            return None
        return d.strftime("%Y-%m-%d")

    dt_match = _DATETIME_RE.match(raw)
    if not dt_match:
        return None
    year, month, day, hour, minute, second = (int(g) for g in dt_match.groups()[:6])
    is_utc = dt_match.group(7) == "Z"
    try:
        dt_naive = datetime(year, month, day, hour, minute, second)
    except ValueError:
        return None

    if is_utc:
        return dt_naive.replace(tzinfo=UTC).strftime("%Y-%m-%dT%H:%M:%SZ")

    tzid = params.get("TZID")
    if tzid:
        offset_str = _tzid_to_offset(tzid, dt_naive)
        if offset_str:
            return f"{dt_naive.strftime('%Y-%m-%dT%H:%M:%S')}{offset_str}"
    return dt_naive.strftime("%Y-%m-%dT%H:%M:%S")


def _extract_organizer(raw_value: str, params: dict[str, str]) -> tuple[str | None, str | None]:
    cn = params.get("CN")
    if not cn:
        # Fallback if CN wasn't parsed as a param
        m = _CN_PARAM_RE.search(raw_value)
        if m:
            cn = m.group(1) or m.group(2)
    name = normalize_text(_unescape_ics_text(cn)) if cn else None
    val = raw_value.strip()
    url: str | None = None
    if val.lower().startswith(("http://", "https://")):
        url = normalize_text(val)
    elif not name and val:
        cleaned = re.sub(r"^mailto:", "", val, flags=re.IGNORECASE).strip()
        name = normalize_text(_unescape_ics_text(cleaned))
    return name, url


def _is_valid_event_block(fields: dict[str, tuple[dict[str, str], str]]) -> tuple[str, str | None, str | None] | None:
    summary_entry = fields.get("SUMMARY")
    if not summary_entry:
        return None
    title = normalize_text(_unescape_ics_text(summary_entry[1]), max_length=512)
    if not title:
        return None

    dtstart_entry = fields.get("DTSTART")
    start_date: str | None = None
    if dtstart_entry:
        start_date = _parse_ics_datetime(dtstart_entry[1], dtstart_entry[0])
        if start_date is None:
            # Malformed DTSTART -> skip event
            return None

    dtend_entry = fields.get("DTEND")
    end_date: str | None = None
    if dtend_entry:
        end_date = _parse_ics_datetime(dtend_entry[1], dtend_entry[0])
        if end_date is not None and start_date is not None and len(start_date) == 10 and len(end_date) == 10:
            # RFC 5545 DATE-only DTEND is exclusive when strictly after DTSTART
            try:
                sd = datetime.strptime(start_date, "%Y-%m-%d").date()
                ed = datetime.strptime(end_date, "%Y-%m-%d").date()
                if ed > sd:
                    end_date = (ed - timedelta(days=1)).isoformat()
            except ValueError:
                pass
    return title, start_date, end_date


def parse_ics_events(ics_text: str, *, source_name: str = "ics_feed", base_url: str | None = None) -> list[RawEvent]:
    """Extract RawEvent objects from an RFC 5545 iCalendar feed."""
    if not ics_text or not ics_text.strip():
        return []

    events: list[RawEvent] = []
    in_vevent = False
    current_fields: dict[str, tuple[dict[str, str], str]] = {}

    for line in _unfold_ics_lines(ics_text):
        upper_line = line.strip().upper()
        if upper_line == "BEGIN:VEVENT":
            in_vevent = True
            current_fields = {}
            continue
        if upper_line == "END:VEVENT":
            if not in_vevent:
                continue
            in_vevent = False
            parsed_core = _is_valid_event_block(current_fields)
            if parsed_core is None:
                logger.debug("Skipping malformed VEVENT block in ICS source %s", source_name)
                current_fields = {}
                continue
            title, start_date, end_date = parsed_core
            desc_entry = current_fields.get("DESCRIPTION")
            description = normalize_text(_unescape_ics_text(desc_entry[1])) if desc_entry else None
            loc_entry = current_fields.get("LOCATION")
            location = normalize_text(_unescape_ics_text(loc_entry[1])) if loc_entry else None
            url_entry = current_fields.get("URL")
            url = normalize_text(url_entry[1]) if url_entry else base_url
            org_entry = current_fields.get("ORGANIZER")
            organizer, organizer_url = _extract_organizer(org_entry[1], org_entry[0]) if org_entry else (None, None)
            title_lower = title.lower()
            is_hack = "hackathon" in title_lower or "buildathon" in title_lower
            events.append(
                RawEvent(
                    source_platform=source_name,
                    title=title,
                    source_url=url,
                    description=description,
                    organizer=organizer,
                    organizer_url=organizer_url,
                    category="Hackathon" if is_hack else "College Event",
                    event_type="hackathon" if is_hack else "meetup",
                    start_date=start_date,
                    end_date=end_date,
                    location=location,
                    registration_url=url,
                )
            )
            current_fields = {}
            continue

        if not in_vevent:
            continue
        parsed = _parse_ics_property(line)
        if parsed is None:
            continue
        prop_name, params, prop_value = parsed
        if prop_name in {"SUMMARY", "DESCRIPTION", "DTSTART", "DTEND", "LOCATION", "URL", "ORGANIZER"}:
            current_fields[prop_name] = (params, prop_value)

    return events


def _load_env_feed_urls() -> list[str]:
    raw = os.environ.get("HACKTRACK_ICS_FEED_URLS", "")
    return [u.strip() for u in raw.split(",") if u.strip()]


class IcsFeedScraper(BaseScraper):
    """Configurable adapter for permitted public iCalendar (.ics) event feeds."""

    source_name = "ics_feed"

    def __init__(self, feed_urls: list[str] | None = None) -> None:
        super().__init__()
        self.feed_urls = list(feed_urls) if feed_urls is not None else _load_env_feed_urls()

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        if not self.feed_urls:
            return []
        collected: list[RawEvent] = []
        headers = {"User-Agent": self.user_agent, "Accept": "text/calendar, text/plain;q=0.9"}
        async with httpx.AsyncClient(timeout=self.timeout_seconds, headers=headers, follow_redirects=True) as client:
            for url in self.feed_urls:
                if len(collected) >= limit:
                    break
                try:
                    validate_public_http_url(url, resolve_dns=True)
                except ValueError as exc:
                    logger.warning(
                        "Scraper %s rejected unsafe URL %s: %s",
                        self.source_name,
                        url,
                        type(exc).__name__,
                    )
                    continue
                if not await self._is_allowed_by_robots(client, url):
                    logger.warning("Scraper %s blocked by robots.txt for %s", self.source_name, url)
                    continue
                await self._respect_rate_limit()
                try:
                    resp = await client.get(url)
                    resp.raise_for_status()
                    collected.extend(parse_ics_events(resp.text, source_name=self.source_name, base_url=url))
                except Exception as exc:  # noqa: BLE001 - isolate failing ICS feed
                    logger.warning(
                        "Scraper %s failed to fetch or parse %s: %s",
                        self.source_name,
                        url,
                        type(exc).__name__,
                    )
                    continue
        return collected[:limit]
