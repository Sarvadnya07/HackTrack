"""Saved-event application rules, lifecycle checks and transaction boundaries."""

import uuid

from app.models.event import Event
from app.repositories.saved_event_repository import SavedEventRepository
from app.schemas.event import EventRead
from app.schemas.saved_event import SavedEventRead


class SavedEventNotFoundError(Exception):
    pass


class SavedEventNotSaveableError(Exception):
    pass


class SavedEventStorageError(Exception):
    pass


class SavedEventService:
    def __init__(self, repository: SavedEventRepository):
        self.repository = repository

    @staticmethod
    def _read(saved_event, event: Event) -> SavedEventRead:
        return SavedEventRead(
            event=EventRead.model_validate(event),
            saved_at=saved_event.created_at,
            saved_status=saved_event.status,
        )

    async def list_saved(self, user_id: uuid.UUID, **filters) -> tuple[list[SavedEventRead], int]:
        try:
            rows, total = await self.repository.list_for_user(user_id, **filters)
            return [self._read(saved, event) for saved, event in rows], total
        except Exception as error:  # noqa: BLE001 - repository boundary
            try:
                await self.repository.db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            raise SavedEventStorageError() from error

    async def save_event(
        self,
        user_id: uuid.UUID,
        event_id: uuid.UUID,
        *,
        status: str = "saved",
    ) -> tuple[SavedEventRead, bool]:
        try:
            event = await self.repository.get_event(event_id)
        except Exception as error:  # noqa: BLE001 - repository boundary
            try:
                await self.repository.db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            raise SavedEventStorageError() from error

        if event is None or event.status == "draft":
            raise SavedEventNotFoundError()
        if event.status != "published":
            raise SavedEventNotSaveableError()

        try:
            saved, created = await self.repository.insert_saved(user_id, event.id, status=status)
            payload = self._read(saved, event)
            await self.repository.db.commit()
            return payload, created
        except Exception as error:  # noqa: BLE001 - transaction boundary
            try:
                await self.repository.db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            raise SavedEventStorageError() from error

    async def remove_event(self, user_id: uuid.UUID, event_id: uuid.UUID) -> int:
        try:
            deleted = await self.repository.delete_saved(user_id, event_id)
            await self.repository.db.commit()
            return deleted
        except Exception as error:  # noqa: BLE001 - transaction boundary
            try:
                await self.repository.db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            raise SavedEventStorageError() from error

    async def update_status(
        self,
        user_id: uuid.UUID,
        event_id: uuid.UUID,
        *,
        status: str,
    ) -> SavedEventRead:
        try:
            updated = await self.repository.update_status(user_id, event_id, status=status)
            if updated is None:
                raise SavedEventNotFoundError()
            saved, event = updated
            payload = self._read(saved, event)
            await self.repository.db.commit()
            return payload
        except SavedEventNotFoundError:
            raise
        except Exception as error:  # noqa: BLE001 - transaction boundary
            try:
                await self.repository.db.rollback()
            except Exception:  # noqa: BLE001 - preserve the original failure
                pass
            raise SavedEventStorageError() from error
