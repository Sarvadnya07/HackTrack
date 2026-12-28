"""Outbound email delivery adapter with honest unconfigured/disabled boundaries."""

from __future__ import annotations

import logging
from dataclasses import dataclass

import httpx
from app.services.notifications.trigger_service import DeliveryResult

logger = logging.getLogger(__name__)

RESEND_API_URL = "https://api.resend.com/emails"
DEFAULT_TIMEOUT_SECONDS = 10.0


@dataclass(frozen=True)
class EmailDeliveryResult(DeliveryResult):
    """Result of an attempted outbound email delivery."""

    provider: str = "none"
    message_id: str | None = None


class EmailAdapter:
    """Protocol/base class for outbound email delivery adapters."""

    provider: str = "none"

    async def send(
        self,
        *,
        to: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> EmailDeliveryResult:
        raise NotImplementedError


class UnconfiguredEmailAdapter(EmailAdapter):
    """Fallback adapter used when email provider credentials are missing."""

    provider = "none"

    async def send(
        self,
        *,
        to: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> EmailDeliveryResult:
        return EmailDeliveryResult(
            channel="email",
            delivered=False,
            reason="not_configured",
            provider=self.provider,
            message_id=None,
        )


class ResendEmailAdapter(EmailAdapter):
    """Email delivery adapter backed by the Resend REST API."""

    provider = "resend"

    def __init__(
        self,
        *,
        api_key: str,
        from_address: str,
        enabled: bool = False,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self._api_key = api_key.strip()
        self._from_address = from_address.strip()
        self._enabled = bool(enabled)
        self._timeout = timeout
        self._client = client

    async def send(
        self,
        *,
        to: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> EmailDeliveryResult:
        if not self._enabled:
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason="disabled",
                provider=self.provider,
                message_id=None,
            )

        if not self._api_key or not self._from_address:
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason="not_configured",
                provider=self.provider,
                message_id=None,
            )

        recipient = to.strip()
        if not recipient:
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason="missing_recipient",
                provider=self.provider,
                message_id=None,
            )

        payload: dict[str, object] = {
            "from": self._from_address,
            "to": [recipient],
            "subject": subject,
            "text": text_body,
        }
        if html_body is not None:
            payload["html"] = html_body

        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        try:
            if self._client is not None:
                response = await self._client.post(
                    RESEND_API_URL,
                    json=payload,
                    headers=headers,
                    timeout=self._timeout,
                )
            else:
                async with httpx.AsyncClient(timeout=self._timeout) as client:
                    response = await client.post(
                        RESEND_API_URL,
                        json=payload,
                        headers=headers,
                    )
        except httpx.TimeoutException:
            logger.warning("Email delivery via %s timed out", self.provider)
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason="timeout",
                provider=self.provider,
                message_id=None,
            )
        except httpx.HTTPError:
            logger.warning("Email delivery via %s failed with network error", self.provider)
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason="network_error",
                provider=self.provider,
                message_id=None,
            )

        if response.status_code == 429:
            logger.warning("Email delivery via %s rate limited (HTTP 429)", self.provider)
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason="rate_limited",
                provider=self.provider,
                message_id=None,
            )

        if response.status_code >= 400:
            reason = f"provider_error_{response.status_code}"
            logger.warning("Email delivery via %s failed (%s)", self.provider, reason)
            return EmailDeliveryResult(
                channel="email",
                delivered=False,
                reason=reason,
                provider=self.provider,
                message_id=None,
            )

        message_id: str | None = None
        try:
            data = response.json()
        except ValueError:
            data = None
        if isinstance(data, dict):
            raw_id = data.get("id")
            if isinstance(raw_id, str) and raw_id.strip():
                message_id = raw_id.strip()

        return EmailDeliveryResult(
            channel="email",
            delivered=True,
            reason=None,
            provider=self.provider,
            message_id=message_id,
        )


def get_email_adapter(
    *,
    resend_api_key: str | None = None,
    from_address: str | None = None,
    enabled: bool = False,
) -> EmailAdapter:
    """Return an email adapter based solely on explicit caller arguments."""
    api_key = (resend_api_key or "").strip()
    sender = (from_address or "").strip()
    if not api_key or not sender:
        return UnconfiguredEmailAdapter()
    return ResendEmailAdapter(
        api_key=api_key,
        from_address=sender,
        enabled=enabled,
    )


__all__ = [
    "EmailAdapter",
    "EmailDeliveryResult",
    "ResendEmailAdapter",
    "UnconfiguredEmailAdapter",
    "get_email_adapter",
]
