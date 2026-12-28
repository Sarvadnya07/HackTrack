"""Trusted WorkOS profile lookup for account provisioning.

Profile attributes (email, verification state, name) must come from a trusted
WorkOS source, never from browser-supplied JSON.  Two trusted sources are
supported:

1. WorkOS User Management API using the server-only Management API key.
2. Profile claims present inside a cryptographically verified WorkOS access
   token (only accepted after signature, issuer and client-binding checks).

If neither source provides a trustworthy email address, callers must return a
clear onboarding requirement instead of inventing an email address.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional
from urllib.parse import quote

import httpx

from app.config import settings
from app.logging_config import log_dependency_failure
from app.services.auth.token_service import (
    VerifiedWorkOSIdentity,
    WorkOSVerificationError,
)

WORKOS_API_BASE_URL = "https://api.workos.com"
_PROFILE_TIMEOUT = httpx.Timeout(10.0, connect=5.0)


@dataclass(frozen=True, slots=True)
class TrustedWorkOSProfile:
    email: Optional[str]
    email_verified: bool
    first_name: Optional[str]
    last_name: Optional[str]
    name: Optional[str]

    @property
    def display_name(self) -> Optional[str]:
        if self.name and self.name.strip():
            return self.name.strip()
        parts = [part.strip() for part in (self.first_name, self.last_name) if part and part.strip()]
        if parts:
            return " ".join(parts)
        if self.email and "@" in self.email:
            return self.email.split("@", 1)[0]
        return None


class WorkOSProfileService:
    """Resolves trusted profile attributes for a verified WorkOS subject."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        http_client: Optional[httpx.AsyncClient] = None,
        base_url: str = WORKOS_API_BASE_URL,
    ) -> None:
        self._api_key = api_key if api_key is not None else settings.workos_management_api_key
        self._http = http_client
        self._base_url = base_url.rstrip("/")

    @property
    def _client(self) -> httpx.AsyncClient:
        if self._http is None:
            self._http = httpx.AsyncClient(timeout=_PROFILE_TIMEOUT, follow_redirects=False)
        return self._http

    async def close(self) -> None:
        if self._http is not None:
            await self._http.aclose()
            self._http = None

    async def resolve(self, identity: VerifiedWorkOSIdentity) -> Optional[TrustedWorkOSProfile]:
        if self._api_key:
            return await self._fetch_from_management_api(identity.subject)
        return self._from_token_claims(identity)

    async def _fetch_from_management_api(self, subject: str) -> TrustedWorkOSProfile:
        url = f"{self._base_url}/user_management/users/{quote(subject, safe='')}"
        try:
            response = await self._client.get(
                url,
                headers={
                    "Authorization": f"Bearer {self._api_key}",
                    "Accept": "application/json",
                },
            )
            response.raise_for_status()
            payload = response.json()
            if not isinstance(payload, dict) or payload.get("id") != subject:
                raise ValueError("WorkOS profile response does not match the verified subject")
        except Exception as error:  # noqa: BLE001 - dependency boundary
            log_dependency_failure("workos.profile.fetch", "workos", error, outcome="unavailable")
            raise WorkOSVerificationError(
                "Unable to load the WorkOS profile",
                code="workos_profile_unavailable",
            ) from None

        raw_email = payload.get("email")
        email = raw_email.strip().lower() if isinstance(raw_email, str) and raw_email.strip() else None
        return TrustedWorkOSProfile(
            email=email,
            email_verified=payload.get("email_verified") is True,
            first_name=payload.get("first_name") if isinstance(payload.get("first_name"), str) else None,
            last_name=payload.get("last_name") if isinstance(payload.get("last_name"), str) else None,
            name=payload.get("name") if isinstance(payload.get("name"), str) else None,
        )

    @staticmethod
    def _from_token_claims(identity: VerifiedWorkOSIdentity) -> Optional[TrustedWorkOSProfile]:
        email = identity.email.strip().lower() if identity.email and identity.email.strip() else None
        if not email:
            return None
        return TrustedWorkOSProfile(
            email=email,
            email_verified=identity.email_verified,
            first_name=identity.first_name,
            last_name=identity.last_name,
            name=identity.name,
        )


async def resolve_trusted_profile(
    identity: VerifiedWorkOSIdentity,
    service: Optional[WorkOSProfileService] = None,
) -> Optional[TrustedWorkOSProfile]:
    """Return trusted profile data from the configured WorkOS source, if any."""
    resolver = service or WorkOSProfileService()
    try:
        return await resolver.resolve(identity)
    finally:
        if service is None:
            await resolver.close()
