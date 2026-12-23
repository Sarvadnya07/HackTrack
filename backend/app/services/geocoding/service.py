"""Geocoding orchestration service.

Coordinates are stored in PostgreSQL and reused. Geocoding is an
operator-controlled, offline enrichment step — never invoked during map reads
or any HTTP request handler.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select

from app.database.session import AsyncSessionLocal
from app.models.event import Event
from app.repositories.event_repository import EventRepository
from app.services.geocoding.provider import (
    GeocodeOutcome,
    GeocodeQuery,
    GeocodeResult,
    GeocodingProvider,
    GeocodingProviderUnavailable,
    is_valid_precision,
)

ONLINE_FORMAT = "online"


class GeocodingService:
    """Orchestrates geocoding for events missing coordinates."""

    def __init__(
        self,
        provider: GeocodingProvider | None,
        repository: EventRepository | None = None,
    ) -> None:
        self.provider = provider
        self.repository = repository or EventRepository
        self._query_cache: dict[str, GeocodeResult | None] = {}

    def _cache_key(self, query: GeocodeQuery) -> str:
        location = (query.location or "").strip().lower()
        city = (query.city or "").strip().lower()
        return f"{location}||{city}"

    @staticmethod
    def _is_blank(value) -> bool:
        return value is None or not str(value).strip()

    @staticmethod
    def _is_online(event: Event) -> bool:
        return (event.format or "").strip().lower() == ONLINE_FORMAT

    def _has_verified_coordinates(self, event: Event) -> bool:
        return (
            event.latitude is not None
            and event.longitude is not None
            and event.location_precision is not None
            and event.location_source is not None
        )

    def _build_query(self, event: Event) -> GeocodeQuery | None:
        """Build a structured geocode query from location + city fields only."""
        if self._is_blank(event.location) and self._is_blank(event.city):
            return None
        return GeocodeQuery(location=event.location, city=event.city)

    async def review(
        self,
        *,
        limit: int = 50,
        apply: bool = False,
        replace_verified: bool = False,
    ) -> list[GeocodeOutcome]:
        if self.provider is None:
            raise GeocodingProviderUnavailable(
                "No geocoding provider is configured."
            )

        outcomes: list[GeocodeOutcome] = []
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(Event).where(
                    Event.latitude.is_(None),
                    Event.longitude.is_(None),
                )
            )
            candidates = list(result.scalars().all())

        processed = 0
        for event in candidates:
            if processed >= limit:
                break
            if self._has_verified_coordinates(event) and not replace_verified:
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=GeocodeQuery(location=None, city=None),
                        result=None, error=None,
                        skipped=True, skip_reason="already_has_verified_coordinates",
                    )
                )
                continue
            if self._is_online(event):
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=GeocodeQuery(location=None, city=None),
                        result=None, error=None,
                        skipped=True, skip_reason="online_event",
                    )
                )
                continue
            query = self._build_query(event)
            if query is None:
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=GeocodeQuery(location=None, city=None),
                        result=None, error=None,
                        skipped=True, skip_reason="blank_or_incomplete_location",
                    )
                )
                continue
            processed += 1
            cached_result = self._query_cache.get(self._cache_key(query))
            if cached_result is not None:
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=query, result=cached_result,
                        error=None, skipped=False, skip_reason=None, cached=True,
                    )
                )
                if apply:
                    await self._persist(session, event, cached_result)
                continue
            try:
                provider_result = await self.provider.geocode(query)
            except Exception as error:  # noqa: BLE001
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=query, result=None,
                        error=str(error), skipped=False, skip_reason=None,
                    )
                )
                continue
            if provider_result is None:
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=query, result=None,
                        error="No geocoding result returned",
                        skipped=False, skip_reason=None,
                    )
                )
                continue
            if not is_valid_precision(provider_result.precision):
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=query, result=provider_result,
                        error=f"Invalid precision '{provider_result.precision}'",
                        skipped=False, skip_reason="invalid_precision",
                    )
                )
                continue
            if not provider_result.source or not provider_result.source.strip():
                outcomes.append(
                    GeocodeOutcome(
                        event_id=str(event.id), title=event.title,
                        query=query, result=provider_result,
                        error="Missing geocoding source",
                        skipped=False, skip_reason="missing_source",
                    )
                )
                continue
            self._query_cache[self._cache_key(query)] = provider_result
            outcomes.append(
                GeocodeOutcome(
                    event_id=str(event.id), title=event.title,
                    query=query, result=provider_result,
                    error=None, skipped=False, skip_reason=None, cached=False,
                )
            )
            if apply:
                await self._persist(session, event, provider_result)

        if apply:
            await session.commit()
        return outcomes

    async def _persist(self, session, event: Event, result: GeocodeResult) -> None:
        event.latitude = result.latitude
        event.longitude = result.longitude
        event.location_precision = result.precision
        event.location_source = result.source
        event.location_geocoded_at = datetime.now(timezone.utc)
        session.add(event)
