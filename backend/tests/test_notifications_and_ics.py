"""Unit tests for the outbound email adapter and RFC 5545 ICS calendar export."""

from __future__ import annotations

import re
from datetime import UTC, date, datetime, timedelta, timezone
from types import SimpleNamespace

import httpx
import pytest
from app.services.calendar.ics_export import (
    PRODID,
    build_event_ics,
    ics_filename_for_event,
)
from app.services.notifications.email_service import (
    RESEND_API_URL,
    EmailDeliveryResult,
    ResendEmailAdapter,
    UnconfiguredEmailAdapter,
    get_email_adapter,
)
from app.services.notifications.trigger_service import DeliveryResult

FIXED_NOW = datetime(2026, 6, 1, 12, 0, 0, tzinfo=UTC)


def _unfold_ics(payload: str) -> str:
    return payload.replace("\r\n ", "")


# ---------------------------------------------------------------------------
# Email adapter tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_get_email_adapter_unconfigured_returns_no_op():
    adapter = get_email_adapter()
    assert isinstance(adapter, UnconfiguredEmailAdapter)

    result = await adapter.send(
        to="user@example.com",
        subject="Hello",
        text_body="Test message",
    )
    assert isinstance(result, EmailDeliveryResult)
    assert isinstance(result, DeliveryResult)
    assert result.channel == "email"
    assert result.delivered is False
    assert result.reason == "not_configured"
    assert result.provider == "none"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_get_email_adapter_disabled_does_not_call_http():
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json={"id": "should-not-happen"})

    adapter = ResendEmailAdapter(
        api_key="re_test_key",
        from_address="noreply@hacktrack.example",
        enabled=False,
        client=httpx.AsyncClient(transport=httpx.MockTransport(handler)),
    )
    result = await adapter.send(
        to="user@example.com",
        subject="Reminder",
        text_body="Body",
    )
    assert calls == 0
    assert result.delivered is False
    assert result.reason == "disabled"
    assert result.provider == "resend"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_resend_adapter_success():
    captured: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["auth"] = request.headers.get("authorization")
        captured["content"] = request.content.decode("utf-8")
        return httpx.Response(200, json={"id": "msg_12345"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_secret_123",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        result = await adapter.send(
            to="dev@example.com",
            subject="Deadline soon",
            text_body="Closes tomorrow.",
            html_body="<p>Closes tomorrow.</p>",
        )

    assert captured["url"] == RESEND_API_URL
    assert captured["auth"] == "Bearer re_secret_123"
    assert "Closes tomorrow." in str(captured["content"])
    assert result.channel == "email"
    assert result.delivered is True
    assert result.reason is None
    assert result.provider == "resend"
    assert result.message_id == "msg_12345"


@pytest.mark.asyncio
async def test_resend_adapter_rate_limited():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"message": "Too many requests"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_secret_123",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        result = await adapter.send(
            to="dev@example.com",
            subject="Test",
            text_body="Body",
        )

    assert result.delivered is False
    assert result.reason == "rate_limited"
    assert result.provider == "resend"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_resend_adapter_server_error():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"message": "Internal error"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_secret_123",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        result = await adapter.send(
            to="dev@example.com",
            subject="Test",
            text_body="Body",
        )

    assert result.delivered is False
    assert result.reason == "provider_error_500"
    assert result.provider == "resend"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_resend_adapter_timeout():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_secret_123",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        result = await adapter.send(
            to="dev@example.com",
            subject="Test",
            text_body="Body",
        )

    assert result.delivered is False
    assert result.reason == "timeout"
    assert result.provider == "resend"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_resend_adapter_network_error():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_secret_123",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        result = await adapter.send(
            to="dev@example.com",
            subject="Test",
            text_body="Body",
        )

    assert result.delivered is False
    assert result.reason == "network_error"
    assert result.provider == "resend"
    assert result.message_id is None


@pytest.mark.asyncio
async def test_resend_adapter_does_not_log_secret_or_body(caplog):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"message": "boom"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        adapter = ResendEmailAdapter(
            api_key="re_super_secret_token",
            from_address="alerts@hacktrack.example",
            enabled=True,
            client=client,
        )
        with caplog.at_level("WARNING"):
            await adapter.send(
                to="private-user@example.com",
                subject="Sensitive Subject",
                text_body="Confidential body content",
            )

    logs = caplog.text
    assert "re_super_secret_token" not in logs
    assert "Confidential body content" not in logs
    assert "private-user@example.com" not in logs


# ---------------------------------------------------------------------------
# ICS calendar export tests
# ---------------------------------------------------------------------------


def test_build_event_ics_with_datetime():
    event = SimpleNamespace(
        id="evt-101",
        title="HackTrack Global Finals",
        description="Build something great.\nBring your laptop.",
        start_date=datetime(2026, 7, 10, 14, 30, 0, tzinfo=timezone(timedelta(hours=5, minutes=30))),
        end_date=datetime(2026, 7, 11, 14, 30, 0, tzinfo=timezone(timedelta(hours=5, minutes=30))),
        registration_deadline=datetime(2026, 7, 1, 18, 0, 0, tzinfo=UTC),
        venue="Convention Center",
        location=None,
        city="Bengaluru",
        state="Karnataka",
        country="India",
        source_url="https://example.com/source",
        registration_url="https://example.com/register",
    )

    ics = build_event_ics(event, now=FIXED_NOW)
    assert ics.endswith("\r\n")
    # Every line ending must be CRLF, never bare LF.
    assert "\n" not in ics.replace("\r\n", "")

    unfolded = _unfold_ics(ics)
    assert f"PRODID:{PRODID}\r\n" in unfolded
    assert "UID:evt-101@hacktrack\r\n" in unfolded
    assert "DTSTAMP:20260601T120000Z\r\n" in unfolded
    assert "DTSTART:20260710T090000Z\r\n" in unfolded
    assert "DTEND:20260711T090000Z\r\n" in unfolded
    assert "SUMMARY:HackTrack Global Finals\r\n" in unfolded
    assert "LOCATION:Convention Center\\, Bengaluru\\, Karnataka\\, India\r\n" in unfolded
    assert "URL:https://example.com/register\r\n" in unfolded
    assert "Registration deadline: 20260701T180000Z" in unfolded


def test_build_event_ics_all_day_date_only():
    event = {
        "id": "all-day-1",
        "title": "Summer Hackathon",
        "description": "Two-day sprint",
        "start_date": date(2026, 8, 1),
        "end_date": date(2026, 8, 2),
        "registration_deadline": None,
        "venue": None,
        "location": "Online",
        "city": None,
        "state": None,
        "country": None,
        "source_url": "https://example.com/hackathon",
        "registration_url": None,
    }

    unfolded = _unfold_ics(build_event_ics(event, now=FIXED_NOW))
    assert "DTSTART;VALUE=DATE:20260801\r\n" in unfolded
    # Exclusive DTEND per RFC 5545 (2026-08-02 inclusive -> 2026-08-03 exclusive).
    assert "DTEND;VALUE=DATE:20260803\r\n" in unfolded
    assert "URL:https://example.com/hackathon\r\n" in unfolded


def test_build_event_ics_missing_end_date():
    dt_event = {
        "id": "no-end-dt",
        "title": "Info Session",
        "start_date": datetime(2026, 9, 1, 10, 0, 0, tzinfo=UTC),
        "end_date": None,
    }
    unfolded_dt = _unfold_ics(build_event_ics(dt_event, now=FIXED_NOW))
    assert "DTSTART:20260901T100000Z\r\n" in unfolded_dt
    assert "DTEND:20260901T110000Z\r\n" in unfolded_dt

    date_event = {
        "id": "no-end-date",
        "title": "One-Day Sprint",
        "start_date": date(2026, 9, 5),
        "end_date": None,
    }
    unfolded_date = _unfold_ics(build_event_ics(date_event, now=FIXED_NOW))
    assert "DTSTART;VALUE=DATE:20260905\r\n" in unfolded_date
    assert "DTEND;VALUE=DATE:20260906\r\n" in unfolded_date


def test_build_event_ics_escapes_special_chars():
    event = {
        "id": "esc-1",
        "title": "AI; ML, & Bots \\ Lab",
        "description": "Line 1; with, comma\\slash\nLine 2",
        "start_date": datetime(2026, 10, 1, 9, 0, 0, tzinfo=UTC),
        "end_date": datetime(2026, 10, 1, 12, 0, 0, tzinfo=UTC),
        "location": "Hall A; Floor 2, West\\Wing",
    }

    unfolded = _unfold_ics(build_event_ics(event, now=FIXED_NOW))
    assert r"SUMMARY:AI\; ML\, & Bots \\ Lab" in unfolded
    assert r"DESCRIPTION:Line 1\; with\, comma\\slash\nLine 2" in unfolded
    assert r"LOCATION:Hall A\; Floor 2\, West\\Wing" in unfolded


def test_build_event_ics_neutralizes_crlf_injection():
    event = {
        "id": "inj-1\r\nX-EVIL:1",
        "title": "Legit Title\r\nBEGIN:VALARM\r\nTRIGGER:PT0S",
        "location": "Room 1\r\nATTACH:https://evil.example/payload",
        "registration_url": "https://example.com/ok\r\nX-INJECTED:true",
        "start_date": datetime(2026, 11, 1, 9, 0, 0, tzinfo=UTC),
    }

    ics = build_event_ics(event, now=FIXED_NOW)
    unfolded = _unfold_ics(ics)
    lines = unfolded.strip("\r\n").split("\r\n")

    assert not any(line.startswith("X-EVIL:") for line in lines)
    assert not any(line.startswith("BEGIN:VALARM") for line in lines)
    assert not any(line.startswith("ATTACH:") for line in lines)
    assert not any(line.startswith("X-INJECTED:") for line in lines)


def test_build_event_ics_skips_unsafe_url_scheme():
    event = {
        "id": "unsafe-url",
        "title": "Bad URL Event",
        "start_date": datetime(2026, 12, 1, 9, 0, 0, tzinfo=UTC),
        "registration_url": "javascript:alert(1)",
        "source_url": "data:text/html,hi",
    }

    unfolded = _unfold_ics(build_event_ics(event, now=FIXED_NOW))
    assert "URL:" not in unfolded


def test_ics_filename_for_event_safe_and_bounded():
    name = ics_filename_for_event(
        "Über Hack: AI / ML — 2026! (Final Edition) " + ("X" * 120),
        "550e8400-e29b-41d4-a716-446655440000",
    )
    assert name.endswith(".ics")
    assert len(name) <= 80
    assert re.fullmatch(r"[a-z0-9-]+\.ics", name)
    assert "550e8400" in name

    fallback = ics_filename_for_event("!!!", "")
    assert fallback == "event.ics"
