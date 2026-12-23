"""Replaceable geocoding provider interface.

Implementations must be deterministic, respect provider rate limits, and never
issue live external requests during map reads. Coordinates are persisted in
PostgreSQL and reused; geocoding is an operator-controlled, offline enrichment
step, not a per-request operation.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, runtime_checkable


@dataclass(frozen=True)
class GeocodeQuery:
    """Normalized structured location input for geocoding.

    Only structured `location` and `city` fields are used. Free-form address
    strings are never constructed from city names.
    """

    location: str | None
    city: str | None


@dataclass(frozen=True)
class GeocodeResult:
    """A single geocoding result with explicit precision and source."""

    latitude: float
    longitude: float
    precision: str
    source: str
    # Human-readable normalized location text preserved from the input.
    display_name: str | None = None


@dataclass(frozen=True)
class GeocodeOutcome:
    """Outcome of geocoding a single event."""

    event_id: str
    title: str
    query: GeocodeQuery
    result: GeocodeResult | None
    error: str | None
    skipped: bool = False
    skip_reason: str | None = None
    cached: bool = False


VALID_PRECISIONS = {"venue", "address", "locality", "city_approximate"}


def is_valid_precision(value: str | None) -> bool:
    return value in VALID_PRECISIONS if value is not None else False


@runtime_checkable
class GeocodingProvider(Protocol):
    """A replaceable geocoding provider.

    Implementations must:
    - Return results with precision in {venue, address, locality, city_approximate}.
    - Never return coordinates without an identifiable source.
    - Honor rate limits internally (e.g. max 1 request/second for Nominatim).
    - Be safe to call only from an operator-controlled command, never from HTTP
      request handlers.
    """

    name: str

    async def geocode(self, query: GeocodeQuery) -> GeocodeResult | None:
        """Geocode a structured location query, or return None if no result."""
        raise NotImplementedError

    async def close(self) -> None:
        """Release provider resources (HTTP clients, etc.)."""
        raise NotImplementedError


class GeocodingProviderError(Exception):
    """Raised when a geocoding provider fails."""


class GeocodingProviderUnavailable(GeocodingProviderError):
    """Raised when no geocoding provider is configured or enabled."""
