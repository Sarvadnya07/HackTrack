"""Tests for connection-level SSRF enforcement and DNS rebinding protection."""

from __future__ import annotations

import asyncio
import socket
import sys
from pathlib import Path

import httpx
import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scrapers.common.base_scraper import (
    BaseScraper,
    RawEvent,
    _pin_url_to_ip,
    resolve_and_validate_public_url,
    validate_public_http_url,
)


class _DummyScraper(BaseScraper):
    source_name = "dummy"
    rate_limit_seconds = 0.0

    async def fetch_events(self, *, limit: int = 20) -> list[RawEvent]:
        return []


def _addrinfo(ip: str, port: int = 443, family: int | None = None) -> tuple:
    if family is None:
        family = socket.AF_INET6 if ":" in ip else socket.AF_INET
    return (family, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", (ip, port))


def test_resolve_and_validate_deduplicates_and_normalizes(monkeypatch):
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda host, port, proto=0: [
            _addrinfo("93.184.216.34", port),
            _addrinfo("::ffff:93.184.216.34", port),
            _addrinfo("2606:2800:220:1:248:1893:25c8:1946", port),
        ],
    )
    host, ips = resolve_and_validate_public_url("https://Example.COM/events")
    assert host == "example.com"
    assert ips == ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"]


@pytest.mark.parametrize(
    "bad_ip",
    [
        "10.0.0.5",
        "::ffff:127.0.0.1",
        "169.254.169.254",
    ],
)
def test_mixed_dns_answer_rejected(monkeypatch, bad_ip):
    monkeypatch.setattr(
        socket,
        "getaddrinfo",
        lambda host, port, proto=0: [
            _addrinfo("93.184.216.34", port),
            _addrinfo(bad_ip, port),
        ],
    )
    with pytest.raises(ValueError, match="non-public IP"):
        resolve_and_validate_public_url("https://rebind.example.com/api")

    with pytest.raises(ValueError, match="non-public IP"):
        validate_public_http_url("https://rebind.example.com/api", resolve_dns=True)


def test_resolve_fails_on_empty_or_gaierror(monkeypatch):
    monkeypatch.setattr(socket, "getaddrinfo", lambda host, port, proto=0: [])
    with pytest.raises(ValueError, match="Could not resolve"):
        resolve_and_validate_public_url("https://empty.example.com/")

    def _boom(host, port, proto=0):
        raise socket.gaierror("DNS failure")

    monkeypatch.setattr(socket, "getaddrinfo", _boom)
    with pytest.raises(ValueError, match="Could not resolve"):
        resolve_and_validate_public_url("https://missing.example.com/")


def test_pin_url_to_ip_brackets_ipv6_and_preserves_metadata():
    ipv6 = "2606:2800:220:1:248:1893:25c8:1946"
    pinned_url, headers, extensions = _pin_url_to_ip(
        "https://events.example.org:8443/v1/list?limit=10",
        ipv6,
    )
    assert pinned_url == f"https://[{ipv6}]:8443/v1/list?limit=10"
    assert headers == {"Host": "events.example.org:8443"}
    assert extensions == {"sni_hostname": "events.example.org"}

    http_url, http_headers, http_extensions = _pin_url_to_ip("http://events.example.org/v1", ipv6)
    assert http_url == f"http://[{ipv6}]/v1"
    assert http_headers == {"Host": "events.example.org"}
    assert http_extensions == {}

    host, ips = resolve_and_validate_public_url(f"https://[{ipv6}]/v1")
    assert host == ipv6
    assert ips == [ipv6]


def test_fetch_json_pins_ip_preserves_host_sni_and_resolves_once(monkeypatch):
    dns_calls: list[str] = []
    captured_requests: list[httpx.Request] = []
    client_kwargs: dict = {}

    def fake_getaddrinfo(host, port, proto=0):
        dns_calls.append(host)
        return [_addrinfo("93.184.216.34", port)]

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(request)
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        return httpx.Response(200, json={"ok": True})

    real_async_client = httpx.AsyncClient
    transport = httpx.MockTransport(handler)

    def patched_async_client(**kwargs):
        client_kwargs.update(kwargs)
        return real_async_client(transport=transport, **kwargs)

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)
    monkeypatch.setattr(httpx, "AsyncClient", patched_async_client)

    scraper = _DummyScraper()
    data = asyncio.run(scraper.fetch_json("https://api.example.com/events", params={"page": 1}))

    assert data == {"ok": True}
    assert dns_calls == ["api.example.com"]
    assert client_kwargs["follow_redirects"] is False
    assert client_kwargs["trust_env"] is False

    assert len(captured_requests) == 2
    for req in captured_requests:
        assert req.url.host == "93.184.216.34"
        assert req.headers["host"] == "api.example.com"
        assert req.extensions.get("sni_hostname") == "api.example.com"
    assert captured_requests[0].url.path == "/robots.txt"
    assert captured_requests[1].url.path == "/events"
    assert captured_requests[1].url.params["page"] == "1"


def test_fetch_json_blocks_redirect_to_private_dns_before_request(monkeypatch):
    dns_calls: list[str] = []
    captured_requests: list[httpx.Request] = []

    def fake_getaddrinfo(host, port, proto=0):
        dns_calls.append(host)
        if host == "public.example.com":
            return [_addrinfo("93.184.216.34", port)]
        if host == "internal.example.com":
            return [_addrinfo("127.0.0.1", port)]
        raise socket.gaierror(f"Unexpected host: {host}")

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(request)
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        return httpx.Response(302, headers={"Location": "https://internal.example.com/secret"})

    real_async_client = httpx.AsyncClient
    transport = httpx.MockTransport(handler)
    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: real_async_client(transport=transport, **kwargs),
    )

    scraper = _DummyScraper()
    with pytest.raises(ValueError, match="non-public IP"):
        asyncio.run(scraper.fetch_json("https://public.example.com/start"))

    assert dns_calls == ["public.example.com", "internal.example.com"]
    assert len(captured_requests) == 2
    assert all(req.url.host == "93.184.216.34" for req in captured_requests)


def test_fetch_text_pins_ip_and_blocks_redirect_to_private_dns(monkeypatch):
    dns_calls: list[str] = []
    captured_requests: list[httpx.Request] = []
    client_kwargs: dict = {}

    def fake_getaddrinfo(host, port, proto=0):
        dns_calls.append(host)
        if host == "calendar.example.org":
            return [_addrinfo("93.184.216.34", port)]
        if host == "metadata.example.org":
            return [_addrinfo("169.254.169.254", port)]
        raise socket.gaierror(f"Unexpected host: {host}")

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(request)
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /\n")
        if request.url.path == "/events.ics":
            return httpx.Response(200, text="BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n")
        return httpx.Response(302, headers={"Location": "https://metadata.example.org/latest/meta-data/"})

    real_async_client = httpx.AsyncClient
    transport = httpx.MockTransport(handler)

    def patched_async_client(**kwargs):
        client_kwargs.update(kwargs)
        return real_async_client(transport=transport, **kwargs)

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)
    monkeypatch.setattr(httpx, "AsyncClient", patched_async_client)

    scraper = _DummyScraper()
    text = asyncio.run(scraper.fetch_text("https://calendar.example.org/events.ics", accept="text/calendar"))
    assert "BEGIN:VCALENDAR" in text
    assert client_kwargs["follow_redirects"] is False
    assert client_kwargs["trust_env"] is False
    assert all(req.url.host == "93.184.216.34" for req in captured_requests)
    assert all(req.headers["host"] == "calendar.example.org" for req in captured_requests)
    assert all(req.extensions.get("sni_hostname") == "calendar.example.org" for req in captured_requests)

    with pytest.raises(ValueError, match="non-public IP"):
        asyncio.run(scraper.fetch_text("https://calendar.example.org/redirect"))
    assert dns_calls == ["calendar.example.org", "calendar.example.org", "metadata.example.org"]
