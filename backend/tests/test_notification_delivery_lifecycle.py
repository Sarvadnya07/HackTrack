"""Tests for notification delivery lifecycle integration and deduplication."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import httpx
import pytest
from app.models.notification import Notification, NotificationPreference
from app.models.user import User
from app.services.notifications.email_service import (
    EmailDeliveryResult,
    ResendEmailAdapter,
)
from app.services.notifications.trigger_service import (
    EmailDeliveryChannel,
    dispatch_external_channels,
    generate_deadline_reminders,
    generate_saved_event_status_alerts,
)


def _make_user(email: str = "dev@hacktrack.example") -> SimpleNamespace:
    return SimpleNamespace(id=uuid.uuid4(), email=email)


def _make_pref(
    user_id,
    *,
    deadline_reminders: bool = True,
    saved_event_updates: bool = True,
    email_enabled: bool = False,
    telegram_enabled: bool = False,
) -> SimpleNamespace:
    return SimpleNamespace(
        user_id=user_id,
        deadline_reminders=deadline_reminders,
        new_recommendations=True,
        saved_event_updates=saved_event_updates,
        email_enabled=email_enabled,
        telegram_enabled=telegram_enabled,
    )


class _SpyEmailChannel(EmailDeliveryChannel):
    def __init__(self, result: EmailDeliveryResult | None = None, *, adapter=None) -> None:
        super().__init__(adapter=adapter)
        self._result = result
        self.calls: list[tuple[str, str, str]] = []

    async def send(self, user: User, title: str, message: str) -> EmailDeliveryResult:
        self.calls.append((user.email, title, message))
        if self._result is not None:
            return self._result
        return await super().send(user, title, message)


# ---------------------------------------------------------------------------
# dispatch_external_channels unit tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_dispatch_email_opted_out_skips_adapter():
    user = _make_user()
    pref = _make_pref(user.id, email_enabled=False, telegram_enabled=False)
    spy = _SpyEmailChannel(
        result=EmailDeliveryResult(
            channel="email",
            delivered=True,
            reason=None,
            provider="resend",
            message_id="should-not-send",
        )
    )

    metadata = await dispatch_external_channels(
        user,
        pref,
        "Deadline soon",
        "Closes in 12h.",
        email_channel=spy,
    )

    assert spy.calls == []
    assert metadata["in_app"] == {"delivered": True, "reason": "stored"}
    assert metadata["email"] == {
        "delivered": False,
        "reason": "opted_out",
        "provider": "none",
    }
    assert metadata["telegram"] == {"delivered": False, "reason": "opted_out"}


@pytest.mark.asyncio
async def test_dispatch_email_enabled_missing_credentials_returns_not_configured(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("EMAIL_FROM", raising=False)
    monkeypatch.delenv("EMAIL_NOTIFICATIONS_ENABLED", raising=False)

    user = _make_user()
    pref = _make_pref(user.id, email_enabled=True, telegram_enabled=True)

    metadata = await dispatch_external_channels(
        user,
        pref,
        "Deadline soon",
        "Closes in 12h.",
    )

    assert metadata["in_app"] == {"delivered": True, "reason": "stored"}
    assert metadata["email"] == {
        "delivered": False,
        "reason": "not_configured",
        "provider": "none",
        "message_id": None,
    }
    assert metadata["telegram"] == {"delivered": False, "reason": "not_configured"}


@pytest.mark.asyncio
async def test_email_channel_reads_env_and_respects_disabled_flag(monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "re_env_key")
    monkeypatch.setenv("EMAIL_FROM", "alerts@hacktrack.example")
    monkeypatch.setenv("EMAIL_NOTIFICATIONS_ENABLED", "false")

    channel = EmailDeliveryChannel()
    result = await channel.send(_make_user(), "Hello", "Body")

    assert result.delivered is False
    assert result.reason == "disabled"
    assert result.provider == "resend"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_dispatch_email_resend_200_records_delivered_and_message_id():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"id": "re_msg_98765"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_test_key",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        user = _make_user()
        pref = _make_pref(user.id, email_enabled=True)
        metadata = await dispatch_external_channels(
            user,
            pref,
            "Deadline soon",
            "Closes in 6h.",
            email_channel=EmailDeliveryChannel(adapter=adapter),
        )

    assert metadata["email"] == {
        "delivered": True,
        "reason": None,
        "provider": "resend",
        "message_id": "re_msg_98765",
    }


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("response_or_exc", "expected_reason"),
    [
        (httpx.Response(429, json={"message": "rate limited"}), "rate_limited"),
        (httpx.Response(500, json={"message": "server error"}), "provider_error_500"),
        ("timeout", "timeout"),
    ],
)
async def test_dispatch_email_resend_failures_record_honest_reason(
    response_or_exc, expected_reason: str
):
    def handler(request: httpx.Request) -> httpx.Response:
        if response_or_exc == "timeout":
            raise httpx.ReadTimeout("timed out", request=request)
        return response_or_exc

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_test_key",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        user = _make_user()
        pref = _make_pref(user.id, email_enabled=True)
        metadata = await dispatch_external_channels(
            user,
            pref,
            "Deadline soon",
            "Closes in 6h.",
            email_channel=EmailDeliveryChannel(adapter=adapter),
        )

    assert metadata["email"] == {
        "delivered": False,
        "reason": expected_reason,
        "provider": "resend",
        "message_id": None,
    }


# ---------------------------------------------------------------------------
# Deduplication + metadata persistence tests for trigger generators
# ---------------------------------------------------------------------------


class _FakeAsyncSession:
    """Minimal AsyncSession double enforcing `(user_id, dedupe_key)` uniqueness."""

    def __init__(self, *, rows, user, pref) -> None:
        self._rows = rows
        self._user = user
        self._pref = pref
        self.notifications: dict[tuple[object, str], dict] = {}
        self.notifications_by_id: dict[object, dict] = {}
        self.committed = 0

    async def get(self, model, ident):
        if model is NotificationPreference and ident == self._pref.user_id:
            return self._pref
        if model is User and ident == self._user.id:
            return self._user
        return None

    async def execute(self, stmt):
        sql = str(stmt)
        if sql.startswith("INSERT INTO notifications"):
            params = stmt.compile().params
            key = (params["user_id"], params["dedupe_key"])
            if key in self.notifications:
                return SimpleNamespace(scalar_one_or_none=lambda: None)
            notif_id = uuid.uuid4()
            record = {
                "id": notif_id,
                "user_id": params["user_id"],
                "dedupe_key": params["dedupe_key"],
                "delivery_metadata": params.get("delivery_metadata"),
            }
            self.notifications[key] = record
            self.notifications_by_id[notif_id] = record
            return SimpleNamespace(scalar_one_or_none=lambda: notif_id)

        if sql.startswith("UPDATE notifications"):
            params = stmt.compile().params
            notif_id = params.get("id_1")
            if notif_id in self.notifications_by_id:
                self.notifications_by_id[notif_id]["delivery_metadata"] = params.get(
                    "delivery_metadata"
                )
            return SimpleNamespace(rowcount=1)

        # Initial SELECT of (SavedEvent.user_id, Event)
        return SimpleNamespace(all=lambda: self._rows)

    async def commit(self):
        self.committed += 1


@pytest.mark.asyncio
async def test_generate_deadline_reminders_deduplicates_and_persists_metadata():
    now = datetime(2026, 6, 1, 12, 0, 0, tzinfo=UTC)
    user = _make_user("alice@hacktrack.example")
    pref = _make_pref(user.id, email_enabled=True, deadline_reminders=True)
    event = SimpleNamespace(
        id=uuid.uuid4(),
        title="Hackathon Alpha",
        status="published",
        registration_deadline=now + timedelta(hours=10),
    )
    db = _FakeAsyncSession(rows=[(user.id, event)], user=user, pref=pref)
    spy = _SpyEmailChannel(
        result=EmailDeliveryResult(
            channel="email",
            delivered=True,
            reason=None,
            provider="resend",
            message_id="msg_deadline_1",
        )
    )

    first_created = await generate_deadline_reminders(db, now=now, email_channel=spy)
    second_created = await generate_deadline_reminders(db, now=now, email_channel=spy)

    assert first_created == 1
    assert second_created == 0
    assert len(spy.calls) == 1
    assert db.committed == 2

    stored = next(iter(db.notifications_by_id.values()))
    assert stored["delivery_metadata"] == {
        "in_app": {"delivered": True, "reason": "stored"},
        "email": {
            "delivered": True,
            "reason": None,
            "provider": "resend",
            "message_id": "msg_deadline_1",
        },
        "telegram": {"delivered": False, "reason": "opted_out"},
    }


@pytest.mark.asyncio
async def test_generate_saved_event_status_alerts_deduplicates_and_persists_metadata():
    user = _make_user("bob@hacktrack.example")
    pref = _make_pref(user.id, email_enabled=True, saved_event_updates=True)
    event = SimpleNamespace(
        id=uuid.uuid4(),
        title="Cancelled Summit",
        status="cancelled",
    )
    db = _FakeAsyncSession(rows=[(user.id, event)], user=user, pref=pref)
    spy = _SpyEmailChannel(
        result=EmailDeliveryResult(
            channel="email",
            delivered=False,
            reason="rate_limited",
            provider="resend",
            message_id=None,
        )
    )

    first_created = await generate_saved_event_status_alerts(db, email_channel=spy)
    second_created = await generate_saved_event_status_alerts(db, email_channel=spy)

    assert first_created == 1
    assert second_created == 0
    assert len(spy.calls) == 1
    assert db.committed == 2

    stored = next(iter(db.notifications_by_id.values()))
    assert stored["delivery_metadata"] == {
        "in_app": {"delivered": True, "reason": "stored"},
        "email": {
            "delivered": False,
            "reason": "rate_limited",
            "provider": "resend",
            "message_id": None,
        },
        "telegram": {"delivered": False, "reason": "opted_out"},
    }
    # Ensure Notification model attribute is referenced cleanly (no typo).
    assert hasattr(Notification, "delivery_metadata")
