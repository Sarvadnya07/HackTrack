"""RFC 5545 iCalendar (.ics) export helpers for HackTrack events."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Mapping
from datetime import UTC, date, datetime, timedelta
from typing import Any

PRODID = "-//HackTrack//Opportunity Calendar//EN"
CRLF = "\r\n"
MAX_LINE_OCTETS = 75
MAX_FILENAME_LENGTH = 80
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")
_NON_SLUG_RE = re.compile(r"[^a-z0-9]+")
_WHITESPACE_RE = re.compile(r"\s+")
_SAFE_UID_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _get_field(event: Any, name: str) -> Any:
    if isinstance(event, Mapping):
        return event.get(name)
    return getattr(event, name, None)


def _strip_single_line(value: Any) -> str:
    """Remove CR/LF and control characters so single-line properties cannot be injected."""
    if value is None:
        return ""
    text = str(value)
    text = text.replace("\r", " ").replace("\n", " ")
    text = _CONTROL_CHARS_RE.sub(" ", text)
    return _WHITESPACE_RE.sub(" ", text).strip()


def _escape_text(value: str) -> str:
    """Escape an RFC 5545 TEXT property value."""
    normalized = value.replace("\r\n", "\n").replace("\r", "\n")
    normalized = normalized.replace("\\", "\\\\")
    normalized = normalized.replace(";", "\\;")
    normalized = normalized.replace(",", "\\,")
    normalized = normalized.replace("\n", "\\n")
    return normalized


def _sanitize_url(value: Any) -> str:
    raw = _strip_single_line(value)
    if not raw:
        return ""
    lower = raw.lower()
    if not lower.startswith(("http://", "https://")):
        return ""
    return raw


def _sanitize_uid(event_id: Any) -> str:
    cleaned = _SAFE_UID_RE.sub("-", _strip_single_line(event_id)).strip("-")
    if not cleaned:
        cleaned = "event"
    return f"{cleaned}@hacktrack"


def _parse_temporal(value: Any) -> datetime | date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        if len(raw) == 10 and raw[4] == "-" and raw[7] == "-":
            return date.fromisoformat(raw)
        iso = raw[:-1] + "+00:00" if raw.endswith("Z") else raw
        return datetime.fromisoformat(iso)
    return None


def _format_utc_datetime(dt: datetime) -> str:
    if dt.tzinfo is None:
        utc_dt = dt.replace(tzinfo=UTC)
    else:
        utc_dt = dt.astimezone(UTC)
    return utc_dt.strftime("%Y%m%dT%H%M%SZ")


def _format_date(value: date) -> str:
    return value.strftime("%Y%m%d")


def _build_location(event: Any) -> str:
    seen: set[str] = set()
    parts: list[str] = []
    for field in ("venue", "location", "city", "state", "country"):
        part = _strip_single_line(_get_field(event, field))
        if not part:
            continue
        key = part.lower()
        if key in seen:
            continue
        seen.add(key)
        parts.append(part)
    return ", ".join(parts)


def _build_description(event: Any, registration_url: str, source_url: str) -> str:
    sections: list[str] = []
    raw_desc = _get_field(event, "description")
    if raw_desc:
        cleaned = str(raw_desc).replace("\r\n", "\n").replace("\r", "\n").strip()
        if cleaned:
            sections.append(cleaned)

    deadline = _parse_temporal(_get_field(event, "registration_deadline"))
    if isinstance(deadline, datetime):
        sections.append(f"Registration deadline: {_format_utc_datetime(deadline)}")
    elif isinstance(deadline, date):
        sections.append(f"Registration deadline: {deadline.isoformat()}")

    if registration_url:
        sections.append(f"Register: {registration_url}")
    if source_url and source_url != registration_url:
        sections.append(f"Source: {source_url}")

    return "\n\n".join(sections)


def _fold_line(line: str) -> str:
    """Fold a content line to at most 75 UTF-8 octets per RFC 5545 Section 3.1."""
    encoded = line.encode("utf-8")
    if len(encoded) <= MAX_LINE_OCTETS:
        return line

    chunks: list[str] = []
    current = ""
    current_bytes = 0
    limit = MAX_LINE_OCTETS

    for ch in line:
        ch_bytes = len(ch.encode("utf-8"))
        if current_bytes + ch_bytes > limit and current:
            chunks.append(current)
            current = ch
            current_bytes = ch_bytes
            limit = MAX_LINE_OCTETS - 1  # account for leading space
        else:
            current += ch
            current_bytes += ch_bytes

    if current:
        chunks.append(current)

    return f"{CRLF} ".join(chunks)


def _dt_properties(start_raw: Any, end_raw: Any) -> tuple[str, str]:
    if isinstance(start_raw, datetime):
        start_utc = (
            start_raw.replace(tzinfo=UTC)
            if start_raw.tzinfo is None
            else start_raw.astimezone(UTC)
        )
        if isinstance(end_raw, datetime):
            end_utc = (
                end_raw.replace(tzinfo=UTC)
                if end_raw.tzinfo is None
                else end_raw.astimezone(UTC)
            )
        elif isinstance(end_raw, date):
            end_utc = datetime(end_raw.year, end_raw.month, end_raw.day, tzinfo=UTC)
        else:
            end_utc = start_utc + timedelta(hours=1)

        if end_utc <= start_utc:
            end_utc = start_utc + timedelta(hours=1)

        return (
            f"DTSTART:{_format_utc_datetime(start_utc)}",
            f"DTEND:{_format_utc_datetime(end_utc)}",
        )

    if isinstance(start_raw, date):
        if isinstance(end_raw, datetime):
            end_day = end_raw.date()
        elif isinstance(end_raw, date):
            end_day = end_raw
        else:
            end_day = start_raw

        end_day = max(end_day, start_raw)

        # RFC 5545 DTEND;VALUE=DATE is non-inclusive.
        exclusive_end = end_day + timedelta(days=1)
        return (
            f"DTSTART;VALUE=DATE:{_format_date(start_raw)}",
            f"DTEND;VALUE=DATE:{_format_date(exclusive_end)}",
        )

    raise ValueError("Event must have a start_date or registration_deadline to export as ICS.")


def build_event_ics(event: Any, *, now: datetime | None = None) -> str:
    """Build an RFC 5545 VCALENDAR payload for a single HackTrack event."""
    start_val = _parse_temporal(_get_field(event, "start_date"))
    end_val = _parse_temporal(_get_field(event, "end_date"))
    if start_val is None:
        start_val = _parse_temporal(_get_field(event, "registration_deadline"))
        end_val = None

    dtstart_line, dtend_line = _dt_properties(start_val, end_val)
    dtstamp = _format_utc_datetime(now or datetime.now(UTC))

    title = _strip_single_line(_get_field(event, "title")) or "HackTrack Event"
    location = _build_location(event)
    registration_url = _sanitize_url(_get_field(event, "registration_url"))
    source_url = _sanitize_url(_get_field(event, "source_url"))
    event_url = registration_url or source_url
    description = _build_description(event, registration_url, source_url)
    uid = _sanitize_uid(_get_field(event, "id"))

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        f"PRODID:{PRODID}",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{dtstamp}",
        dtstart_line,
        dtend_line,
        f"SUMMARY:{_escape_text(title)}",
    ]

    if location:
        lines.append(f"LOCATION:{_escape_text(location)}")
    if description:
        lines.append(f"DESCRIPTION:{_escape_text(description)}")
    if event_url:
        lines.append(f"URL:{event_url}")

    lines.extend(["END:VEVENT", "END:VCALENDAR"])

    folded = [_fold_line(line) for line in lines]
    return CRLF.join(folded) + CRLF


def ics_filename_for_event(title: str, event_id: str) -> str:
    """Generate a safe, bounded ASCII `.ics` filename for Content-Disposition."""
    ascii_title = (
        unicodedata.normalize("NFKD", title or "").encode("ascii", "ignore").decode("ascii")
    )
    slug = _NON_SLUG_RE.sub("-", ascii_title.lower()).strip("-") or "event"

    ascii_id = (
        unicodedata.normalize("NFKD", str(event_id or ""))
        .encode("ascii", "ignore")
        .decode("ascii")
    )
    id_part = _NON_SLUG_RE.sub("", ascii_id.lower())[:8]

    extension = ".ics"
    suffix = f"-{id_part}" if id_part else ""
    max_slug_len = MAX_FILENAME_LENGTH - len(extension) - len(suffix)
    trimmed_slug = slug[:max_slug_len].strip("-") or "event"

    return f"{trimmed_slug}{suffix}{extension}"


__all__ = ["PRODID", "build_event_ics", "ics_filename_for_event"]
