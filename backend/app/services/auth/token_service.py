"""WorkOS AuthKit access-token verification.

Independently validates WorkOS-issued access tokens against trusted WorkOS
JWKS.  Never trusts issuer, audience, or subject claims from an unverified
JWT.  Fails closed when keys cannot be verified.

RSA signatures (RS256/RS384/RS512) are verified with pure-Python RSA
PKCS#1 v1.5 math so production verification does not require an extra
cryptography dependency.  EC signatures use PyJWT when the optional
cryptography package is available.

The service supports keyless AuthKit: validation relies on WorkOS-issued
cryptographic signatures only, never on a browser-supplied secret or the
encrypted AuthKit session cookie.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Optional

import httpx
import jwt
from jwt import PyJWTError

from app.config import settings
from app.logging_config import log_dependency_failure, log_event

_RSA_ALGORITHMS = {
    "RS256": (hashlib.sha256, bytes.fromhex("3031300d060960864801650304020105000420")),
    "RS384": (hashlib.sha384, bytes.fromhex("3041300d060960864801650304020205000430")),
    "RS512": (hashlib.sha512, bytes.fromhex("3051300d060960864801650304020305000440")),
}
_EC_ALGORITHMS = {"ES256", "ES384", "ES512"}
_SUPPORTED_ALGORITHMS = set(_RSA_ALGORITHMS) | _EC_ALGORITHMS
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


def _b64url_decode(segment: str) -> bytes:
    padded = segment + "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


def _jwk_to_rsa_numbers(jwk: dict) -> tuple[int, int]:
    try:
        n = int.from_bytes(_b64url_decode(str(jwk["n"])), "big")
        e = int.from_bytes(_b64url_decode(str(jwk["e"])), "big")
    except Exception:  # noqa: BLE001 - malformed JWK
        raise WorkOSVerificationError("Invalid RSA signing key", code="workos_invalid_jwk") from None
    if n <= 0 or e <= 0:
        raise WorkOSVerificationError("Invalid RSA signing key", code="workos_invalid_jwk")
    return n, e


def _verify_rsa_pkcs1v15(alg: str, signing_input: bytes, signature: bytes, jwk: dict) -> bool:
    hash_fn, prefix = _RSA_ALGORITHMS[alg]
    n, e = _jwk_to_rsa_numbers(jwk)
    key_size = (n.bit_length() + 7) // 8
    if len(signature) != key_size:
        return False
    signature_int = int.from_bytes(signature, "big")
    if signature_int >= n:
        return False
    encoded = pow(signature_int, e, n).to_bytes(key_size, "big")
    digest_info = prefix + hash_fn(signing_input).digest()
    if key_size < len(digest_info) + 11:
        return False
    padding_len = key_size - len(digest_info) - 3
    expected = b"\x00\x01" + b"\xff" * padding_len + b"\x00" + digest_info
    return hmac.compare_digest(encoded, expected)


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
        except PyJWTError:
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

        parts = token.split(".")
        if len(parts) != 3:
            raise WorkOSVerificationError("Token is malformed", code="workos_invalid_token")
        header_segment, payload_segment, signature_segment = parts

        if alg in _RSA_ALGORITHMS:
            if signing_key.get("kty") != "RSA":
                raise WorkOSVerificationError(
                    "Signing key type does not match the token algorithm",
                    code="workos_invalid_token",
                )
            try:
                signature = _b64url_decode(signature_segment)
            except Exception:  # noqa: BLE001
                raise WorkOSVerificationError("Token signature is invalid", code="workos_invalid_token") from None
            signing_input = f"{header_segment}.{payload_segment}".encode("ascii")
            if not _verify_rsa_pkcs1v15(alg, signing_input, signature, signing_key):
                raise WorkOSVerificationError("Token signature is invalid", code="workos_invalid_token")
            try:
                payload = json.loads(_b64url_decode(payload_segment))
            except Exception:  # noqa: BLE001
                raise WorkOSVerificationError("Token payload is malformed", code="workos_invalid_token") from None
            if not isinstance(payload, dict):
                raise WorkOSVerificationError("Token payload is malformed", code="workos_invalid_token")
        else:
            payload = self._decode_ec_token(token, signing_key, alg)

        identity = self._build_verified_identity(payload)

        log_event(
            "WorkOS access token verified",
            operation="workos.token.verify",
            outcome="ok",
            level=20,
        )
        return identity

    def _decode_ec_token(self, token: str, signing_key: dict, alg: str) -> dict:
        try:
            public_key = self._jwk_to_public_key(signing_key)
        except WorkOSVerificationError:
            raise
        except Exception:  # noqa: BLE001 - optional cryptography dependency
            raise WorkOSVerificationError(
                "Unable to load the WorkOS signing key",
                code="workos_key_lookup_failed",
            ) from None
        try:
            payload = jwt.decode(
                token,
                public_key,
                algorithms=[alg],
                issuer=self._issuer,
                options={
                    "verify_signature": True,
                    "verify_exp": False,
                    "verify_nbf": False,
                    "verify_iat": False,
                    "verify_iss": True,
                    "verify_aud": False,
                },
                leeway=self._tolerance,
            )
        except jwt.InvalidIssuerError:
            raise WorkOSVerificationError(
                "Token issuer does not match the trusted WorkOS environment",
                code="workos_wrong_issuer",
            ) from None
        except PyJWTError:
            raise WorkOSVerificationError("Token signature is invalid", code="workos_invalid_token") from None
        if not isinstance(payload, dict):
            raise WorkOSVerificationError("Token payload is malformed", code="workos_invalid_token")
        return payload

    def _build_verified_identity(self, payload: dict) -> VerifiedWorkOSIdentity:
        now = time.time()
        raw_exp = payload.get("exp")
        raw_iat = payload.get("iat")
        if (
            isinstance(raw_exp, bool)
            or not isinstance(raw_exp, (int, float))
            or isinstance(raw_iat, bool)
            or not isinstance(raw_iat, (int, float))
        ):
            raise WorkOSVerificationError("Token is missing required claims", code="workos_invalid_token")

        if now - self._tolerance >= raw_exp:
            raise WorkOSVerificationError("Token has expired", code="workos_token_expired")
        if raw_iat > now + self._tolerance:
            raise WorkOSVerificationError("Token issue time is in the future", code="workos_invalid_token")
        raw_nbf = payload.get("nbf")
        if raw_nbf is not None:
            if isinstance(raw_nbf, bool) or not isinstance(raw_nbf, (int, float)):
                raise WorkOSVerificationError("Token not-before claim is invalid", code="workos_invalid_token")
            if now + self._tolerance < raw_nbf:
                raise WorkOSVerificationError("Token is not active yet", code="workos_invalid_token")

        issuer = payload.get("iss")
        if issuer != self._issuer:
            raise WorkOSVerificationError(
                "Token issuer does not match the trusted WorkOS environment",
                code="workos_wrong_issuer",
            )

        sub = payload.get("sub")
        if not isinstance(sub, str) or not sub.strip():
            raise WorkOSVerificationError(
                "Token is missing a subject claim",
                code="workos_missing_subject",
            )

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
        session_id = payload.get("sid")
        authenticated_at = payload.get("auth_time")
        if authenticated_at is not None and (
            isinstance(authenticated_at, bool) or not isinstance(authenticated_at, (int, float))
        ):
            raise WorkOSVerificationError("Token authentication time is invalid", code="workos_invalid_token")
        raw_scopes = payload.get("scope", "")
        scopes = frozenset(str(raw_scopes).split()) if raw_scopes else frozenset()

        return VerifiedWorkOSIdentity(
            subject=sub.strip(),
            issuer=self._issuer,
            client_id=self._client_id,
            session_id=session_id if isinstance(session_id, str) else None,
            issued_at=int(raw_iat),
            expires_at=int(raw_exp),
            authenticated_at=int(authenticated_at) if authenticated_at is not None else None,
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
        if kty in {"EC", "OKP"}:
            from jwt.algorithms import ECAlgorithm

            return ECAlgorithm.from_jwk(jwk)
        raise WorkOSVerificationError(
            f"Unsupported WorkOS signing key type {kty!r}",
            code="workos_unsupported_key_type",
        )
