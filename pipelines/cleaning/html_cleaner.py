"""HTML stripping and text/encoding normalization utilities for scraped events."""

from __future__ import annotations

import html
import re
import unicodedata

_SCRIPT_STYLE_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.IGNORECASE | re.DOTALL)
_TAG_RE = re.compile(r"<[^>]+>")
_MULTI_SPACE_RE = re.compile(r"[ \t\r\f\v]+")
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")


def clean_html(raw: str | None) -> str | None:
    """Strip HTML tags/scripts, decode entities, and normalize whitespace."""
    if raw is None:
        return None
    text = _SCRIPT_STYLE_RE.sub(" ", str(raw))
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"</(p|div|li|h[1-6])>", "\n", text, flags=re.IGNORECASE)
    text = _TAG_RE.sub(" ", text)
    text = html.unescape(text)
    text = unicodedata.normalize("NFKC", text)
    lines = [_MULTI_SPACE_RE.sub(" ", line).strip() for line in text.splitlines()]
    cleaned = _MULTI_NEWLINE_RE.sub("\n\n", "\n".join(lines)).strip()
    return cleaned or None


def normalize_text(raw: str | None, *, max_length: int | None = None) -> str | None:
    """Normalize single-line text fields (titles, organizers, venues)."""
    cleaned = clean_html(raw)
    if not cleaned:
        return None
    single = _MULTI_SPACE_RE.sub(" ", cleaned.replace("\n", " ")).strip()
    if max_length is not None and len(single) > max_length:
        single = single[:max_length].rstrip()
    return single or None
