"""Date and datetime normalization returning UTC-aware datetimes or dates."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))

_DATE_FORMATS = (
    "%Y-%m-%d",
    "%d/%m/%Y",
    "%d-%m-%Y",
    "%d %B %Y",
    "%d %b %Y",
    "%B %d, %Y",
    "%b %d, %Y",
    "%Y/%m/%d",
)

_DATETIME_FORMATS = (
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d %H:%M",
    "%d/%m/%Y %H:%M",
    "%d-%m-%Y %H:%M",
    "%d %b %Y %H:%M",
    "%B %d, %Y %H:%M",
)


def _strip_ordinals(value: str) -> str:
    return re.sub(r"\b(\d{1,2})(st|nd|rd|th)\b", r"\1", value, flags=re.IGNORECASE)


def parse_datetime_utc(raw: str | datetime | date | None, *, default_tz: timezone = IST) -> datetime | None:
    """Parse common ISO, Indian (DD/MM/YYYY), and English date strings into UTC datetime."""
    if raw is None:
        return None
    if isinstance(raw, datetime):
        dt = raw if raw.tzinfo is not None else raw.replace(tzinfo=default_tz)
        return dt.astimezone(timezone.utc)
    if isinstance(raw, date):
        return datetime(raw.year, raw.month, raw.day, tzinfo=default_tz).astimezone(timezone.utc)

    text = _strip_ordinals(str(raw).strip())
    if not text:
        return None

    # ISO-8601 (handles trailing 'Z')
    iso_candidate = text[:-1] + "+00:00" if text.endswith("Z") else text
    try:
        dt = datetime.fromisoformat(iso_candidate)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=default_tz)
        return dt.astimezone(timezone.utc)
    except ValueError:
        pass

    for fmt in _DATETIME_FORMATS:
        try:
            return datetime.strptime(text, fmt).replace(tzinfo=default_tz).astimezone(timezone.utc)
        except ValueError:
            continue

    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).replace(tzinfo=default_tz).astimezone(timezone.utc)
        except ValueError:
            continue

    return None


def parse_date(raw: str | datetime | date | None) -> date | None:
    """Parse a date string into a calendar date without inventing invalid dates."""
    if raw is None:
        return None
    if isinstance(raw, datetime):
        return raw.date()
    if isinstance(raw, date):
        return raw

    text = _strip_ordinals(str(raw).strip())
    if not text:
        return None

    # Prefer ISO date prefix directly so calendar date is not shifted across timezones
    if re.match(r"^\d{4}-\d{2}-\d{2}", text):
        try:
            return date.fromisoformat(text[:10])
        except ValueError:
            return None

    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue

    dt = parse_datetime_utc(text)
    return dt.date() if dt is not None else None
