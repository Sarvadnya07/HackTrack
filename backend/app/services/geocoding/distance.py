"""Pure-Python geospatial distance and bounding-box helpers for HackTrack.

All functions validate coordinate ranges explicitly and never fabricate
coordinates for events that are missing latitude/longitude.
"""

from __future__ import annotations

import math
from collections.abc import Iterable

EARTH_RADIUS_KM = 6371.0088


def _validate_coordinates(lat: float, lon: float) -> None:
    if not math.isfinite(lat) or not (-90.0 <= lat <= 90.0):
        raise ValueError(f"Latitude must be finite and within [-90, 90]; got {lat!r}.")
    if not math.isfinite(lon) or not (-180.0 <= lon <= 180.0):
        raise ValueError(
            f"Longitude must be finite and within [-180, 180]; got {lon!r}."
        )


def _validate_radius_km(radius_km: float) -> None:
    if not math.isfinite(radius_km) or radius_km < 0.0:
        raise ValueError(
            f"Radius must be finite and non-negative; got {radius_km!r}."
        )


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 points."""
    _validate_coordinates(lat1, lon1)
    _validate_coordinates(lat2, lon2)

    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    sin_half_phi = math.sin(delta_phi / 2.0)
    sin_half_lambda = math.sin(delta_lambda / 2.0)
    a = sin_half_phi * sin_half_phi + (
        math.cos(phi1) * math.cos(phi2) * sin_half_lambda * sin_half_lambda
    )
    a = min(1.0, max(0.0, a))
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_KM * c


def bounding_box_for_radius(
    lat: float,
    lon: float,
    radius_km: float,
) -> tuple[float, float, float, float]:
    """Return a clamped `(west, south, east, north)` bounding box around a point."""
    _validate_coordinates(lat, lon)
    _validate_radius_km(radius_km)

    angular_distance = radius_km / EARTH_RADIUS_KM
    delta_lat = math.degrees(angular_distance)

    south = max(-90.0, lat - delta_lat)
    north = min(90.0, lat + delta_lat)

    cos_lat = math.cos(math.radians(lat))
    if south <= -90.0 or north >= 90.0 or cos_lat <= 1e-12:
        west = -180.0
        east = 180.0
    else:
        sin_ratio = math.sin(angular_distance) / cos_lat
        if sin_ratio >= 1.0:
            west = -180.0
            east = 180.0
        else:
            delta_lon = math.degrees(math.asin(sin_ratio))
            west = max(-180.0, lon - delta_lon)
            east = min(180.0, lon + delta_lon)

    return (west, south, east, north)


def sort_events_by_distance(
    events: Iterable[object],
    origin_lat: float,
    origin_lon: float,
    *,
    max_distance_km: float | None = None,
) -> list[tuple[object, float | None]]:
    """Sort events by distance from `(origin_lat, origin_lon)`.

    Events missing `latitude` or `longitude` are kept with distance `None` when
    `max_distance_km is None` (placed after events with coordinates), and
    filtered out only when a strict `max_distance_km` radius is requested.
    """
    _validate_coordinates(origin_lat, origin_lon)
    if max_distance_km is not None:
        _validate_radius_km(max_distance_km)

    located: list[tuple[object, float]] = []
    missing_coords: list[tuple[object, None]] = []

    for event in events:
        lat = getattr(event, "latitude", None)
        lon = getattr(event, "longitude", None)
        if lat is None or lon is None:
            if max_distance_km is None:
                missing_coords.append((event, None))
            continue

        distance = haversine_km(origin_lat, origin_lon, lat, lon)
        if max_distance_km is not None and distance > max_distance_km:
            continue
        located.append((event, distance))

    located.sort(key=lambda item: item[1])
    return [*located, *missing_coords]
