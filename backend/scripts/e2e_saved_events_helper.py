"""Insert saved-event fixtures for isolated browser tests.

Run only against the isolated loopback test database on port 55432:
    HACKTRACK_E2E_DATABASE_URL=postgresql+asyncpg://... python scripts/e2e_saved_events_helper.py add-user-saved <user_id> <event_id> [...]
"""

import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
from uuid import UUID, uuid4

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402

from app.models.event import Event  # noqa: E402
from app.models.saved_event import SavedEvent  # noqa: E402
from app.models.user import User  # noqa: F401,E402 - register FK target metadata

DATABASE_URL = os.environ.get("HACKTRACK_E2E_DATABASE_URL", "")
if not DATABASE_URL:
    raise SystemExit("Set HACKTRACK_E2E_DATABASE_URL to the isolated test database.")
_parsed = urlparse(DATABASE_URL)
if (
    _parsed.hostname not in {"127.0.0.1", "localhost"}
    or _parsed.port != 55432
    or _parsed.path.lstrip("/") != "hacktrack_security_test"
):
    raise SystemExit("Refusing a non-isolated PostgreSQL URL.")


async def add_user_saved(user_id: UUID, event_ids: list[UUID]) -> None:
    engine = create_async_engine(DATABASE_URL)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    base = datetime(2026, 12, 16, 12, 0, tzinfo=timezone.utc)
    async with session_factory() as session:
        for index, event_id in enumerate(event_ids):
            event = await session.get(Event, event_id)
            if event is None:
                raise SystemExit(f"Unknown E2E event {event_id}")
            existing = (await session.execute(
                select(SavedEvent).where(
                    SavedEvent.user_id == user_id,
                    SavedEvent.event_id == event_id,
                )
            )).scalar_one_or_none()
            timestamp = base + timedelta(minutes=index)
            if existing is None:
                session.add(SavedEvent(
                    id=uuid4(),
                    user_id=user_id,
                    event_id=event_id,
                    status="saved",
                    created_at=timestamp,
                    updated_at=timestamp,
                ))
            else:
                existing.created_at = timestamp
                existing.updated_at = timestamp
        await session.commit()
    await engine.dispose()


def main() -> None:
    if len(sys.argv) < 4 or sys.argv[1] != "add-user-saved":
        raise SystemExit("Usage: add-user-saved <user_id> <event_id> [<event_id> ...]")
    user_id = UUID(sys.argv[2])
    event_ids = [UUID(value) for value in sys.argv[3:]]
    asyncio.run(add_user_saved(user_id, event_ids))
    print(f"Saved fixture rows prepared for {len(event_ids)} events.")


if __name__ == "__main__":
    main()
