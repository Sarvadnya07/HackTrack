"""Currency and prize-pool normalization without fabricated FX conversions."""

from __future__ import annotations

import re
from dataclasses import dataclass

_INR_PATTERN = re.compile(
    r"(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|l|lac|lakh|lakhs|cr|crore|crores)?",
    re.IGNORECASE,
)
_INR_SUFFIX_PATTERN = re.compile(
    r"([\d,]+(?:\.\d+)?)\s*(k|thousand|l|lac|lakh|lakhs|cr|crore|crores)?\s*(?:inr|rupees?)\b",
    re.IGNORECASE,
)
_USD_PATTERN = re.compile(
    r"(?:\$|usd)\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|m|million)?",
    re.IGNORECASE,
)

_MULTIPLIERS = {
    "k": 1_000,
    "thousand": 1_000,
    "l": 100_000,
    "lac": 100_000,
    "lakh": 100_000,
    "lakhs": 100_000,
    "cr": 10_000_000,
    "crore": 10_000_000,
    "crores": 10_000_000,
    "m": 1_000_000,
    "million": 1_000_000,
}


@dataclass(frozen=True)
class NormalizedPrize:
    display: str | None
    amount_inr: int | None = None
    amount_usd: int | None = None


def _to_int(num_str: str, suffix: str | None) -> int | None:
    try:
        base = float(num_str.replace(",", ""))
    except ValueError:
        return None
    if base < 0:
        return None
    mult = _MULTIPLIERS.get((suffix or "").lower(), 1)
    return int(round(base * mult))


def normalize_prize_pool(raw: str | None) -> NormalizedPrize:
    """Extract structured INR or USD prize pool amounts without fabricating FX rates."""
    if raw is None:
        return NormalizedPrize(display=None)
    text = str(raw).strip()
    if not text:
        return NormalizedPrize(display=None)

    inr_match = _INR_PATTERN.search(text) or _INR_SUFFIX_PATTERN.search(text)
    if inr_match:
        amount = _to_int(inr_match.group(1), inr_match.group(2))
        if amount is not None and amount > 0:
            return NormalizedPrize(display=f"INR {amount:,}", amount_inr=amount)

    usd_match = _USD_PATTERN.search(text)
    if usd_match:
        amount = _to_int(usd_match.group(1), usd_match.group(2))
        if amount is not None and amount > 0:
            return NormalizedPrize(display=f"USD {amount:,}", amount_usd=amount)

    return NormalizedPrize(display=text[:100])
