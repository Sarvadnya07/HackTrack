"""Event similarity scoring for cross-source deduplication."""

from __future__ import annotations

import re
from datetime import date
from difflib import SequenceMatcher

try:  # Optional acceleration; fall back to stdlib if not installed.
    from rapidfuzz import fuzz as _rapidfuzz  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover
    _rapidfuzz = None

_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]+")
_SPACE_RE = re.compile(r"\s+")


def normalize_match_key(value: str | None) -> str:
    if not value:
        return ""
    lowered = value.lower().strip()
    lowered = _NON_ALNUM_RE.sub(" ", lowered)
    return _SPACE_RE.sub(" ", lowered).strip()


def text_similarity(left: str | None, right: str | None) -> float:
    """Return similarity score in [0.0, 1.0]."""
    a = normalize_match_key(left)
    b = normalize_match_key(right)
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    if _rapidfuzz is not None:
        return float(_rapidfuzz.token_set_ratio(a, b)) / 100.0
    seq = SequenceMatcher(None, a, b).ratio()
    tokens_a = set(a.split())
    tokens_b = set(b.split())
    if tokens_a and tokens_b:
        overlap = len(tokens_a & tokens_b) / min(len(tokens_a), len(tokens_b))
        return max(seq, overlap * 0.85)
    return seq


def are_duplicate_events(
    event_a: dict,
    event_b: dict,
    *,
    title_threshold: float = 0.85,
) -> bool:
    """Return True if two normalized event dicts represent the same opportunity."""
    url_a = (event_a.get("source_url") or "").strip().lower()
    url_b = (event_b.get("source_url") or "").strip().lower()
    if url_a and url_b and url_a == url_b:
        return True

    title_sim = text_similarity(event_a.get("title"), event_b.get("title"))
    if title_sim < title_threshold:
        return False

    date_a = event_a.get("start_date")
    date_b = event_b.get("start_date")
    if isinstance(date_a, date) and isinstance(date_b, date):
        if abs((date_a - date_b).days) > 1:
            return False

    org_a = event_a.get("organizer")
    org_b = event_b.get("organizer")
    if org_a and org_b:
        return text_similarity(org_a, org_b) >= 0.70

    return True
