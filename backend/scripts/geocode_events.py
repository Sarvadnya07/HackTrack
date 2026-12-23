"""Operator-controlled geocoding command for HackTrack events.

Usage (dry-run by default):
    python -m scripts.geocode_events --limit 50

Apply results:
    python -m scripts.geocode_events --apply --limit 50

This command is intentionally offline with respect to HTTP request handlers.
It only runs when explicitly invoked by an operator. No provider account or
payment is required unless you configure a commercial geocoding provider.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from datetime import datetime, timezone

from app.config import settings
from app.services.geocoding.provider import GeocodeQuery
from app.services.geocoding.service import GeocodingService


class _DisabledProvider:
    """Placeholder provider used when geocoding is not enabled.

    Geocoding is disabled by default to comply with Nominatim usage policy and
    to avoid unexpected external network calls.
    """

    name = "disabled"

    async def geocode(self, query: GeocodeQuery):
        return None

    async def close(self):
        return None


async def main() -> int:
    parser = argparse.ArgumentParser(
        description="Geocode events missing verified coordinates (dry-run by default)."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Persist geocoding results to PostgreSQL. Without this flag the command is dry-run only.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=50,
        help="Maximum number of candidate events to process (default: 50).",
    )
    parser.add_argument(
        "--replace-verified",
        action="store_true",
        help="Also re-geocode events that already have verified coordinates.",
    )
    parser.add_argument(
        "--enable-provider",
        action="store_true",
        help="Enable the geocoding provider. Without this, the command reports what "
        "would be geocoded but does not call any external service.",
    )
    args = parser.parse_args()

    provider = None if not args.enable_provider else _DisabledProvider()
    service = GeocodingService(provider=provider)

    try:
        outcomes = await service.review(
            limit=args.limit,
            apply=args.apply,
            replace_verified=args.replace_verified,
        )
    except Exception as error:  # noqa: BLE001 - CLI boundary
        print(f"geocoding failed: {error}", file=sys.stderr)
        return 1

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "apply": args.apply,
        "limit": args.limit,
        "replace_verified": args.replace_verified,
        "provider_enabled": args.enable_provider,
        "total_outcomes": len(outcomes),
        "skipped": sum(1 for o in outcomes if o.skipped),
        "geocoded": sum(1 for o in outcomes if not o.skipped and o.result is not None),
        "failed": sum(1 for o in outcomes if not o.skipped and o.result is None and o.error),
        "outcomes": [
            {
                "event_id": o.event_id,
                "title": o.title,
                "skipped": o.skipped,
                "skip_reason": o.skip_reason,
                "cached": o.cached,
                "error": o.error,
                "result": (
                    {
                        "latitude": o.result.latitude,
                        "longitude": o.result.longitude,
                        "precision": o.result.precision,
                        "source": o.result.source,
                        "display_name": o.result.display_name,
                    }
                    if o.result is not None
                    else None
                ),
            }
            for o in outcomes
        ],
    }

    print(json.dumps(report, indent=2))

    if not args.apply:
        print(
            "\nDry-run complete. No coordinates were persisted. "
            "Re-run with --apply to persist results.",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
