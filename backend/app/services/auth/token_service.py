"""WorkOS AuthKit access-token verification.

Independently validates WorkOS-issued access tokens against trusted WorkOS
JWKS.  Never trusts issuer, audience, or subject claims from an unverified
JWT.  Fails closed when keys cannot be verified.

The service supports keyless AuthKit: validation relies on WorkOS-issued
cryptographic signatures only, never on a browser-supplied secret or the
encrypted AuthKit session cookie.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Optional

import httpx
import jwt
from jwt import PyJWTError

from app.config import settings
from app.logging_config import log_dependency_failure, log_event

_SUPPORTED_ALGORITHMS = {"RS256", "RS384", "RS512", "ES256", "ES384", "ES512"}
_CLOCK_LEEWAY_SECONDS = 30


@dataclass(frozen=True, slots=True)
class VerifiedWorkOSIdentity:
    """A WorkOS identity validated solely from the JWT signature and claims.

    Only fields that can be cryptographically verified are exposed.  No
    browser-supplied data, no WorkOS organization roles, and no raw tokens
    are stored here.
    """

    subject: str
    issuer: str
    client_id: str
    session_id: Optional[str]
    issued_at: int
    expires_at: int
    authenticated_at: Optional[int]
    scopes: frozenset
    # Optional profile claims when present in the signed access token. These
    # are only trusted because the token signature and claims were verified.
    email: Optional[str] = None
    email_verified: bool = False
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    name: Optional[str] = None


class WorkOSVerificationError(Exception):
    """Raised when a WorkOS access token cannot be cryptographically verified."""

    def __init__(self, message: str, *, code: str = "workos_verification_failed"):
        super().__init__(message)
        self.code = code


class WorkOSTokenService:
    """Verifies WorkOS AuthKit access tokens against trusted WorkOS JWKS."""

    def __init__(
        self,
        client_id: Optional[str] = None,
        issuer: Optional[str] = None,
        jwks_url: Optional[str] = None,
        tolerance_seconds: int = _CLOCK_LEEWAY_SECONDS,
        jwks_cache_ttl_seconds: int = 300,
        http_client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        self._client_id = client_id or settings.WORKOS_CLIENT_ID
        self._issuer = issuer or settings.WORKOS_ISSUER
        self._jwks_url = jwks_url or settings.workos_jwks_url
        self._tolerance = max(0, min(tolerance_seconds, 300))
        self._cache_ttl = max(30, min(jwks_cache_ttl_seconds, 86400))
        self._http: Optional[httpx.AsyncClient] = http_client
        self._jwks_cache: Optional[dict] = None
        self._jwks_fetched_at: float = 0.0

    @property
    def _client(self) -> httpx.AsyncClient:
        if self._http is None:
            self._http = httpx.AsyncClient(
                timeout=httpx.Timeout(10.0, connect=5.0),
                follow_redirects=True,
            )
        return self._http

    async def close(self) -> None:
        if self._http is not None:
            await self._http.aclose()
            self._http = None

    # ── JWKS retrieval ───────────────────────────────────────

    async def _fetch_jwks(self) -> dict:
        if not self._jwks_url:
            raise WorkOSVerificationError(
                "WorkOS JWKS URL is not configured",
                code="workos_jwks_not_configured",
            )
        log_event(
            "Fetching WorkOS JWKS",
            operation="workos.jwks.fetch",
            outcome="attempted",
            level=20,
        )
        try:
            response = await self._client.get(self._jwks_url)
            response.raise_for_status()
            jwks = response.json()
            if not isinstance(jwks, dict) or "keys" not in jwks:
                raise ValueError("JWKS response is missing a keyset")
            self._jwks_cache = jwks
            self._jwks_fetched_at = time.monotonic()
            log_event(
                "WorkOS JWKS fetched",
                operation="workos.jwks.fetch",
                outcome="ok",
                level=20,
            )
            return jwks
        except (httpx.HTTPError, ValueError, Exception) as error:  # noqa: BLE001
            log_dependency_failure(
                "workos.jwks.fetch",
                "workos_jwks",
                error,
                outcome="unavailable",
            )
            raise WorkOSVerificationError(
                "Unable to retrieve WorkOS JWKS",
                code="workos_jwks_unavailable",
            ) from None

    def _cached_jwks(self) -> Optional[dict]:
        if self._jwks_cache is None:
            return None
        if time.monotonic() - self._jwks_fetched_at > self._cache_ttl:
            return None
        return self._jwks_cache

    async def _get_signing_key(self, kid: str) -> dict:
        """Return the JWK matching ``kid``, refreshing the cache once if needed."""
        jwks = self._cached_jwks()
        if jwks is None:
            jwks = await self._fetch_jwks()

        keys = jwks.get("keys", [])
        for key in keys:
            if key.get("kid") == kid:
                return key

        # Unknown kid: refresh once and retry (handles key rotation).
        log_event(
            f"Unknown WorkOS JWKS kid {kid!r}; refreshing JWKS",
            operation="workos.jwks.refresh",
            outcome="attempted",
            level=20,
        )
        jwks = await self._fetch_jwks()
        for key in jwks.get("keys", []):
            if key.get("kid") == kid:
                return key

        raise WorkOSVerificationError(
            f"WorkOS JWKS has no key for kid {kid!r}",
            code="workos_unknown_kid",
        )

    # ── Token verification ───────────────────────────────────

    async def verify_access_token(self, token: str) -> VerifiedWorkOSIdentity:
        """Verify a WorkOS access token and return a typed verified identity.

        Raises WorkOSVerificationError on any verification failure.
        """
        if not token or not isinstance(token, str):
            raise WorkOSVerificationError(
                "Access token is required",
                code="workos_token_missing",
            )

        if not self._client_id or not self._issuer:
            raise WorkOSVerificationError(
                "WorkOS verification is not configured",
                code="workos_not_configured",
            )

        try:
            unverified_header = jwt.get_unverified_header(token)
        except PyJWTError as error:
            raise WorkOSVerificationError(
                "Unable to read token header",
                code="workos_invalid_header",
            ) from None

        alg = unverified_header.get("alg")
        if alg not in _SUPPORTED_ALGORITHMS:
            raise WorkOSVerificationError(
                f"Unsupported token algorithm {alg!r}",
                code="workos_unsupported_algorithm",
            )

        kid = unverified_header.get("kid")
        if not kid:
            raise WorkOSVerificationError(
                "Token header is missing a key ID",
                code="workos_missing_kid",
            )

        try:
            signing_key = await self._get_signing_key(kid)
        except WorkOSVerificationError:
            raise
        except Exception as error:  # noqa: BLE001
            log_dependency_failure(
                "workos.jwks.lookup",
                "workos_jwks",
                error,
                outcome="unavailable",
            )
            raise WorkOSVerificationError(
                "Unable to resolve WorkOS signing key",
                code="workos_key_lookup_failed",
            ) from None

        public_key = self._jwk_to_public_key(signing_key)

        try:
            # WorkOS AuthKit access tokens bind to the application through the
            # ``client_id`` claim and do not include ``aud`` by default. Signature,
            # issuer, expiry and client-binding checks are still enforced below.
            payload = jwt.decode(
                token,
                public_key,
                algorithms=[alg],
                issuer=self._issuer,
                options={
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_nbf": True,
                    "verify_iat": True,
                    "verify_iss": True,
                    "verify_aud": False,
                    "require": ["exp", "iat", "iss", "sub", "client_id"],
                },
                leeway=self._tolerance,
            )
        except jwt.ExpiredSignatureError as error:
            raise WorkOSVerificationError(
                "Token has expired",
                code="workos_token_expired",
            ) from None
        except jwt.InvalidIssuerError as error:
            raise WorkOSVerificationError(
                "Token issuer does not match the trusted WorkOS environment",
                code="workos_wrong_issuer",
            ) from None
        except jwt.InvalidAudienceError as error:
            raise WorkOSVerificationError(
                "Token audience does not match the configured application",
                code="workos_wrong_client_id",
            ) from None
        except PyJWTError as error:
            raise WorkOSVerificationError(
                f"Token verification failed: {type(error).__name__}",
                code="workos_invalid_token",
            ) from None

        sub = payload.get("sub")
        if not isinstance(sub, str) or not sub.strip():
            raise WorkOSVerificationError(
                "Token is missing a subject claim",
                code="workos_missing_subject",
            )

        issued_at = int(payload.get("iat", 0))
        expires_at = int(payload.get("exp", 0))
        session_id = payload.get("sid")
        authenticated_at = payload.get("auth_time")
        if authenticated_at is not None:
            authenticated_at = int(authenticated_at)

        raw_scopes = payload.get("scope", "")
        scopes = frozenset(str(raw_scopes).split()) if raw_scopes else frozenset()

        token_client_id = payload.get("client_id")
        if not isinstance(token_client_id, str) or token_client_id != self._client_id:
            raise WorkOSVerificationError(
                "Token client ID does not match the configured application",
                code="workos_wrong_client_id",
            )
        audience = payload.get("aud")
        if audience is not None:
            audience_values = audience if isinstance(audience, list) else [audience]
            if self._client_id not in audience_values:
                raise WorkOSVerificationError(
                    "Token audience does not match the configured application",
                    code="workos_wrong_client_id",
                )

        email = payload.get("email")
        email_verified = payload.get("email_verified") is True
        first_name = payload.get("first_name")
        last_name = payload.get("last_name")
        full_name = payload.get("name")

        log_event(
            "WorkOS access token verified",
            operation="workos.token.verify",
            outcome="ok",
            level=20,
        )

        return VerifiedWorkOSIdentity(
            subject=sub.strip(),
            issuer=self._issuer,
            client_id=self._client_id,
            session_id=session_id if isinstance(session_id, str) else None,
            issued_at=issued_at,
            expires_at=expires_at,
            authenticated_at=authenticated_at,
            scopes=scopes,
            email=email.strip() if isinstance(email, str) and email.strip() else None,
            email_verified=email_verified,
            first_name=first_name if isinstance(first_name, str) else None,
            last_name=last_name if isinstance(last_name, str) else None,
            name=full_name if isinstance(full_name, str) else None,
        )

    @staticmethod
    def _jwk_to_public_key(jwk: dict):
        kty = jwk.get("kty")
        if kty == "RSA":
            return jwt.algorithms.RSAAlgorithm.from_jwk(jwk)
        if kty in {"EC", "OKP"}:
            from jwt.algorithms import ECAlgorithm

            return ECAlgorithm.from_jwk(jwk)
        raise WorkOSVerificationError(
            f"Unsupported WorkOS signing key type {kty!r}",
            code="workos_unsupported_key_type",
        )
