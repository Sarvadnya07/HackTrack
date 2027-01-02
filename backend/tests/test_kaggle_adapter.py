"""Tests for the Kaggle official API adapter and ingestion worker jobs."""

from __future__ import annotations

import logging
import sys
from pathlib import Path
from unittest.mock import AsyncMock

import httpx
import pytest

_REPO_ROOT = Path(__file__).resolve().parents[2]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from app.workers.jobs import JOB_REGISTRY, ingest_ics_feeds_job, ingest_kaggle_job

from scrapers.sources.kaggle_scraper import KaggleScraper, parse_kaggle_payload


@pytest.mark.asyncio
async def test_missing_credentials_returns_empty_without_http_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("KAGGLE_USERNAME", raising=False)
    monkeypatch.delenv("KAGGLE_KEY", raising=False)

    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(200, json=[])

    scraper = KaggleScraper(transport=httpx.MockTransport(handler))
    events = await scraper.fetch_events(limit=10)

    assert events == []
    assert calls == 0


@pytest.mark.asyncio
async def test_pagination_across_two_pages_up_to_limit() -> None:
    pages_requested: list[str | None] = []

    def handler(request: httpx.Request) -> httpx.Response:
        page = request.url.params.get("page")
        pages_requested.append(page)
        if page == "1":
            return httpx.Response(
                200,
                json=[
                    {"title": "Comp One", "ref": "comp-one", "reward": "$10,000"},
                    {"title": "Comp Two", "ref": "comp-two", "reward": "Knowledge"},
                ],
            )
        if page == "2":
            return httpx.Response(
                200,
                json=[
                    {"title": "Comp Three", "ref": "comp-three", "reward": "$5,000"},
                    {"title": "Comp Four", "ref": "comp-four", "reward": "$2,000"},
                ],
            )
        return httpx.Response(200, json=[])

    scraper = KaggleScraper(
        username="demo_user",
        api_key="demo_key",
        transport=httpx.MockTransport(handler),
    )
    scraper.rate_limit_seconds = 0.0

    events = await scraper.fetch_events(limit=3)

    assert pages_requested == ["1", "2"]
    assert [e.title for e in events] == ["Comp One", "Comp Two", "Comp Three"]
    assert events[0].source_url == "https://www.kaggle.com/competitions/comp-one"
    assert events[0].prize_pool == "$10,000"
    assert events[1].prize_pool is None


@pytest.mark.asyncio
async def test_429_retry_after_retries_and_succeeds(monkeypatch: pytest.MonkeyPatch) -> None:
    attempts = 0
    slept: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        slept.append(seconds)

    monkeypatch.setattr("scrapers.sources.kaggle_scraper.asyncio.sleep", fake_sleep)

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(429, headers={"Retry-After": "999"}, json={"error": "rate_limited"})
        return httpx.Response(200, json=[{"title": "Recovered After 429", "ref": "rec-429"}])

    scraper = KaggleScraper(
        username="u_test",
        api_key="k_test",
        transport=httpx.MockTransport(handler),
    )
    scraper.rate_limit_seconds = 0.0
    scraper.max_retry_after_seconds = 5.0

    events = await scraper.fetch_events(limit=1)

    assert attempts == 2
    assert slept == [5.0]  # capped at max_retry_after_seconds
    assert [e.title for e in events] == ["Recovered After 429"]


@pytest.mark.asyncio
async def test_500_transient_error_retries_and_succeeds(monkeypatch: pytest.MonkeyPatch) -> None:
    attempts = 0
    slept: list[float] = []

    async def fake_sleep(seconds: float) -> None:
        slept.append(seconds)

    monkeypatch.setattr("scrapers.sources.kaggle_scraper.asyncio.sleep", fake_sleep)

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(500, json={"error": "server_error"})
        return httpx.Response(200, json=[{"title": "Recovered After 500", "ref": "rec-500"}])

    scraper = KaggleScraper(
        username="u_test",
        api_key="k_test",
        transport=httpx.MockTransport(handler),
    )
    scraper.rate_limit_seconds = 0.0
    scraper.backoff_base_seconds = 0.1

    events = await scraper.fetch_events(limit=1)

    assert attempts == 2
    assert slept == [0.1]
    assert [e.title for e in events] == ["Recovered After 500"]


def test_parse_kaggle_payload_skips_malformed_records() -> None:
    payload = {
        "competitions": [
            "not-a-dict",
            {"title": ""},
            {"title": 12345},
            {"ref": "missing-title"},
            {
                "title": "  Valid <b>ML</b> Cup  ",
                "ref": "valid-ml-cup",
                "tags": ["bad-tag", {"name": "NLP"}, {"name": ""}],
                "reward": "$25,000",
                "enabledDate": "2026-01-01T00:00:00Z",
                "deadline": "2026-02-01T00:00:00Z",
            },
            {
                "title": "Bad Tags Type",
                "tags": "not-a-list",
                "enabledDate": 999,
            },
        ]
    }
    events = parse_kaggle_payload(payload)
    assert len(events) == 2
    assert events[0].title == "Valid ML Cup"
    assert events[0].tags == ["NLP"]
    assert events[0].source_url == "https://www.kaggle.com/competitions/valid-ml-cup"
    assert events[1].title == "Bad Tags Type"
    assert events[1].tags == []
    assert events[1].start_date is None


@pytest.mark.asyncio
async def test_credentials_never_leaked_in_logs(
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret_user = "super_secret_kaggle_user"
    secret_key = "super_secret_kaggle_api_key_987654"

    async def fake_sleep(seconds: float) -> None:
        return None

    monkeypatch.setattr("scrapers.sources.kaggle_scraper.asyncio.sleep", fake_sleep)

    attempts = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(500, text=f"echo {secret_key}")
        return httpx.Response(200, json=[{"title": "Log Check Comp", "ref": "log-check"}])

    scraper = KaggleScraper(
        username=secret_user,
        api_key=secret_key,
        transport=httpx.MockTransport(handler),
    )
    scraper.rate_limit_seconds = 0.0

    with caplog.at_level(logging.DEBUG, logger="hacktrack.scrapers.kaggle"):
        events = await scraper.fetch_events(limit=1)

    assert len(events) == 1
    log_text = caplog.text
    assert secret_user not in log_text
    assert secret_key not in log_text
    assert "Authorization" not in log_text
    assert "Basic " not in log_text


@pytest.mark.asyncio
async def test_worker_jobs_return_not_configured_when_env_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("KAGGLE_USERNAME", raising=False)
    monkeypatch.delenv("KAGGLE_KEY", raising=False)
    monkeypatch.delenv("HACKTRACK_ICS_FEED_URLS", raising=False)

    assert "ingest_kaggle" in JOB_REGISTRY
    assert "ingest_ics_feeds" in JOB_REGISTRY

    fake_db = AsyncMock()

    kaggle_res = await ingest_kaggle_job(fake_db)
    assert kaggle_res["source"] == "kaggle"
    assert kaggle_res["status"] == "not_configured"
    assert kaggle_res["inserted"] == 0

    ics_res = await ingest_ics_feeds_job(fake_db)
    assert ics_res["source"] == "ics_feed"
    assert ics_res["status"] == "not_configured"
    assert ics_res["inserted"] == 0
