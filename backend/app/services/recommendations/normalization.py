"""Deterministic text normalization for recommendation signals.

Normalization is intentionally exact after cleanup. It does not use stemming,
edit distance or fuzzy matching, so short skills such as "C" cannot match
unrelated words or symbols such as "C++".
"""

from collections.abc import Iterable
import re
import unicodedata

# Characters that commonly separate words in skill and city values. The plus
# and hash symbols are preserved so "C++" and "C#" stay distinct from "C".
_SEPARATORS = re.compile(r"[\s\-_/.,]+")
_ARRAY_SEPARATORS = re.compile(r"[,;/]+")


def clean_display(value: object) -> str:
    """Return trimmed, whitespace-collapsed display text, or an empty string."""
    if not isinstance(value, str):
        return ""
    return " ".join(value.split())


def normalize_key(value: object) -> str:
    """Return a stable comparison key for a single value.

    Case, Unicode compatibility forms, whitespace and common separators are
    normalized. Meaningful programming symbols (``+`` and ``#``) are kept.
    """
    display = clean_display(value)
    if not display:
        return ""
    folded = unicodedata.normalize("NFKC", display).casefold()
    return _SEPARATORS.sub("", folded)


def normalize_values(values: Iterable[object] | object | None) -> list[tuple[str, str]]:
    """Normalize a list-like field into ordered ``(key, display)`` pairs.

    Values can arrive as a PostgreSQL array, a list, or (for malformed legacy
    data) a single string. Comma, semicolon and slash separators split combined
    entries. Duplicate keys keep the first spelling. Invalid values are ignored.
    """
    if values is None:
        return []
    if isinstance(values, str):
        raw_values: Iterable[object] = [values]
    elif isinstance(values, Iterable):
        raw_values = values
    else:
        return []

    normalized: list[tuple[str, str]] = []
    seen: set[str] = set()
    for raw in raw_values:
        display = clean_display(raw)
        if not display:
            continue
        chunks = _ARRAY_SEPARATORS.split(display) if _ARRAY_SEPARATORS.search(display) else [display]
        for chunk in chunks:
            chunk_display = clean_display(chunk)
            key = normalize_key(chunk_display)
            if key and key not in seen:
                seen.add(key)
                normalized.append((key, chunk_display))
    return normalized


def normalize_display_map(values: Iterable[object] | object | None) -> dict[str, str]:
    """Return an insertion-ordered mapping of normalized key to display value."""
    return dict(normalize_values(values))
