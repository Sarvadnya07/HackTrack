"""WorkOS token verification, trusted profile and unified-auth unit tests.

All tokens and keys here are synthetic test fixtures. No real WorkOS access
token or secret is used.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import time
from types import SimpleNamespace
from uuid import uuid4

import jwt
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from starlette.requests import Request

from app.api.routes.auth import verify_password
from app.config import settings
from app.dependencies import (
    LegacySession,
    WorkOSIdentity,
    get_current_authenticated_user,
    get_current_workos_identity,
)
from app.services.auth.profile_service import TrustedWorkOSProfile, WorkOSProfileService
from app.services.auth.token_service import (
    VerifiedWorkOSIdentity,
    WorkOSTokenService,
    WorkOSVerificationError,
)

ISSUER = "https://api.workos.com/"
CLIENT_ID = "client_syntheticstagingtest"
KID = "synthetic-key-1"


# Synthetic 2048-bit RSA test keys (not used anywhere outside these tests).
_RSA_KEYS = [
    {
        "n": int(
            "a7cc323aa621bd3b088d1a78124423ae1f4e9b4cd8c7b7335caa7cd1bd54973f"
            "1ae1203c5db2c2e34804cb5460ffdd2f0ce7d6c907616601d002577266a79e13"
            "669fc9b204468ed5a1104b07404db13b8974b9323109ff4fa9aa6e2d928c29d6"
            "28ca45f2d36679df12357b4032d59520635a0eb3c5c680b4257495fd072b2c19"
            "0c051cfc168527e29b9ab753b6ba64eee5b239858b8e365a66c3c817a579def8"
            "dffbc26cdd3ec37f018128478c2441d09e9b69db8796d9c404f84092d1507abc"
            "443518579914eebfa416a3df65977d67ec104360cfcdeb8f3300805c6d306e1d"
            "994580ec7d147b568dd1cd90b29fdbea1346ad46f1f727490e9d8978e078b575",
            16,
        ),
        "e": 65537,
        "d": int(
            "4307036d801d6c1c9fbed5baeef8ff13b7f7cb7b7800d742921a9c3fa014a1521"
            "8e7a2dbda45e529ab041740be7a969d0bd7b4699b2421fe495c161861bf451ad4"
            "dcb15205f935674aae5a7a2c0a9ce87e70fce57ac7569038e3169de7b34ba6fb"
            "a64928c59f62c163e1af3926d5407bae9433d94600943ae1d75f6eb2a561387e"
            "8998ba067194f316cee389b99d029e03a869abf1a7d3ddd81055930a28af1fa0"
            "bdf9d8034ab015f20fc68150edf1e3de11779f2324a824d26a51e6cd514d5207"
            "c27c76e8448b95d763a2a9fcf503c58ab09c85405981692c4069b2e505ef0453"
            "94ed32b3427379434928c968657b71414a17cd51bdb0bc606334b1b3f026c5",
            16,
        ),
    },
    {
        "n": int(
            "c1a0206bdf79c475b8fb3b736a71a12968cb13982ad708583f0febf63494a54d"
            "a0d955a70ab4e303f058e503a136dc44a65317a61c5329c8f9a8e535b13a7650"
            "43f98aeb5938213cb2350685c2c0f3ed30392d86ce596fe25b8f96d755d275b7"
            "985b796c43a19cc9e40e7af01358de30a91b19668fa0657cda4c980ed1cb1633"
            "692eb67985a96f3ff02a8b123db9b6685a7d4ae9278f346a1c467bae73dc52c0"
            "573b51f4b1ac4a5d4b06b72938c3d2398f60c8a2e225e394f4c0f80b421de750"
            "fa1c8116943f5a25d00715a5c5797353d042b876eb9af238053c4646697044a4"
            "2532d1ed48f364039e384bbe3e67e5d951ac77aac18fb390c8ac075c41947171",
            16,
        ),
        "e": 65537,
        "d": int(
            "33fa4159d3f703373afe2e5a7053aa98cc29dfcbb48c5f101975b3b9372a4429"
            "cfa928261c68ac9c6d13dffe96737cb3ed16573ddf52afdfe4ad6342839e170e"
            "bb00ad3b3a8b27d8fc59e1b35cb1a189a5ad63bc517e8edb6c0ae2ca519e9abd"
            "3b682af35640772f774a2fd46ccd297054a512af8694df49a1ec77d15a9e330a"
            "079663776c77cb1a7fec4f9db537fe947b74cc7c4dc5eb5a976644d9acae0ffe"
            "30d23e1d8ebd78c0bb9731a64796487b5c957a40272ccc3f26de52ce42cf35cb"
            "80123eca1d84f84f603f6085ca0cf569aad39a239f9c8c3f3485a30494ed4feb"
            "e64904cd404b6a0c913411cd08febb6240b1dd85b3bf3b3e81c8ba8e01d41ec5",
            16,
        ),
    },
]


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _int_to_b64url(value: int) -> str:
    return _b64url(value.to_bytes((value.bit_length() + 7) // 8, "big"))


def _rsa_keypair(index=0, kid=KID):
    key = {**_RSA_KEYS[index], "kid": kid}
    public_jwk = {
        "kty": "RSA",
        "use": "sig",
        "alg": "RS256",
        "kid": kid,
        "n": _int_to_b64url(key["n"]),
        "e": _int_to_b64url(key["e"]),
    }
    return key, {"keys": [public_jwk]}


class FakeResponse:
    def __init__(self, payload, status=200):
        self._payload = payload
        self.status_code = status

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError("http error")

    def json(self):
        return self._payload


class FakeJWKSClient:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = 0

    async def get(self, _url, **_kwargs):
        self.calls += 1
        response = self.responses[min(self.calls - 1, len(self.responses) - 1)]
        if isinstance(response, Exception):
            raise response
        return FakeResponse(response)


class FakeProfileClient:
    def __init__(self, payload=None, error=None):
        self.payload = payload
        self.error = error
        self.calls = 0

    async def get(self, _url, headers=None):
        self.calls += 1
        assert headers["Authorization"].startswith("Bearer ")
        if self.error:
            raise self.error
        return FakeResponse(self.payload)


def _claims(**overrides):
    now = int(time.time())
    payload = {
        "iss": ISSUER,
        "sub": "user_01SYNTHETIC",
        "client_id": CLIENT_ID,
        "iat": now,
        "exp": now + 300,
        "sid": "session_01SYNTHETIC",
        "scope": "openid profile email",
    }
    payload.update(overrides)
    return payload


def _sign(key, claims, *, kid=KID, algorithm="RS256"):
    assert algorithm == "RS256"
    headers = {"alg": "RS256", "typ": "JWT"}
    if kid:
        headers["kid"] = kid
    header_segment = _b64url(json.dumps(headers, separators=(",", ":")).encode("utf-8"))
    payload_segment = _b64url(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_segment}.{payload_segment}".encode("ascii")
    digest = hashlib.sha256(signing_input).digest()
    prefix = bytes.fromhex("3031300d060960864801650304020105000420")
    key_size = (key["n"].bit_length() + 7) // 8
    digest_info = prefix + digest
    encoded = b"\x00\x01" + b"\xff" * (key_size - len(digest_info) - 3) + b"\x00" + digest_info
    signature = pow(int.from_bytes(encoded, "big"), key["d"], key["n"]).to_bytes(key_size, "big")
    return f"{header_segment}.{payload_segment}.{_b64url(signature)}"


def _service(private_key, jwks, responses=None):
    client = FakeJWKSClient(responses if responses is not None else [jwks])
    return WorkOSTokenService(
        client_id=CLIENT_ID,
        issuer=ISSUER,
        jwks_url="https://api.workos.com/sso/jwks/" + CLIENT_ID,
        http_client=client,
    ), client


def test_valid_authkit_token_without_aud_uses_client_id_claim():
    private_key, jwks = _rsa_keypair()
    service, _ = _service(private_key, jwks)
    token = _sign(private_key, _claims(email="USER@Example.com", email_verified=True, first_name="Ada", last_name="Lovelace"))
    identity = asyncio.run(service.verify_access_token(token))
    assert identity.subject == "user_01SYNTHETIC"
    assert identity.client_id == CLIENT_ID
    assert identity.issuer == ISSUER
    assert identity.email == "USER@Example.com"
    assert identity.email_verified is True
    assert identity.first_name == "Ada"
    assert identity.last_name == "Lovelace"


def test_valid_token_with_matching_audience_is_accepted():
    private_key, jwks = _rsa_keypair()
    service, _ = _service(private_key, jwks)
    identity = asyncio.run(service.verify_access_token(_sign(private_key, _claims(aud=[CLIENT_ID, "other"]))))
    assert identity.subject == "user_01SYNTHETIC"


@pytest.mark.parametrize(
    "overrides, expected_code",
    [
        ({"iss": "https://attacker.invalid/"}, "workos_wrong_issuer"),
        ({"client_id": "client_wrong"}, "workos_wrong_client_id"),
        ({"aud": "client_wrong"}, "workos_wrong_client_id"),
        ({"exp": int(time.time()) - 600}, "workos_token_expired"),
        ({"client_id": None}, "workos_wrong_client_id"),
    ],
)
def test_invalid_claims_are_rejected(overrides, expected_code):
    private_key, jwks = _rsa_keypair()
    service, _ = _service(private_key, jwks)
    claims = _claims(**overrides)
    token = _sign(private_key, claims)
    with pytest.raises(WorkOSVerificationError) as error:
        asyncio.run(service.verify_access_token(token))
    assert error.value.code == expected_code


def test_tampered_token_is_rejected():
    private_key, jwks = _rsa_keypair()
    service, _ = _service(private_key, jwks)
    token = _sign(private_key, _claims())
    head, payload, signature = token.split(".")
    tampered = f"{head}.{payload}.{signature[:-2]}{'AA' if not signature.endswith('AA') else 'BB'}"
    with pytest.raises(WorkOSVerificationError) as error:
        asyncio.run(service.verify_access_token(tampered))
    assert error.value.code == "workos_invalid_token"


def test_unknown_kid_refreshes_jwks_once():
    private_key, jwks = _rsa_keypair()
    rotated_key, rotated_jwks = _rsa_keypair(index=1, kid="rotated-key-2")
    service, client = _service(private_key, jwks, responses=[jwks, rotated_jwks])
    token = _sign(rotated_key, _claims(), kid="rotated-key-2")
    identity = asyncio.run(service.verify_access_token(token))
    assert identity.subject == "user_01SYNTHETIC"
    assert client.calls == 2


def test_unknown_kid_after_refresh_is_rejected():
    private_key, jwks = _rsa_keypair()
    service, client = _service(private_key, jwks)
    with pytest.raises(WorkOSVerificationError) as error:
        asyncio.run(service.verify_access_token(_sign(private_key, _claims(), kid="missing-key")))
    assert error.value.code == "workos_unknown_kid"
    assert client.calls == 2


def test_jwks_unavailable_fails_closed():
    private_key, _ = _rsa_keypair()
    service, _ = _service(private_key, None, responses=[OSError("network down")])
    with pytest.raises(WorkOSVerificationError) as error:
        asyncio.run(service.verify_access_token(_sign(private_key, _claims())))
    assert error.value.code == "workos_jwks_unavailable"


def test_unsupported_algorithm_and_missing_kid_are_rejected():
    private_key, jwks = _rsa_keypair()
    service, _ = _service(private_key, jwks)
    none_header = _b64url(json.dumps({"alg": "none", "kid": KID}, separators=(",", ":")).encode("utf-8"))
    none_payload = _b64url(json.dumps(_claims(), separators=(",", ":")).encode("utf-8"))
    none_token = f"{none_header}.{none_payload}."
    hs_token = jwt.encode(_claims(), key="shared-secret-value", algorithm="HS256", headers={"kid": KID})
    for bad_token in (hs_token, none_token):
        with pytest.raises(WorkOSVerificationError) as alg_error:
            asyncio.run(service.verify_access_token(bad_token))
        assert alg_error.value.code == "workos_unsupported_algorithm"
    with pytest.raises(WorkOSVerificationError) as kid_error:
        asyncio.run(service.verify_access_token(_sign(private_key, _claims(), kid=None)))
    assert kid_error.value.code == "workos_missing_kid"


def test_trusted_profile_prefers_management_api_when_configured():
    client = FakeProfileClient(payload={
        "id": "user_01SYNTHETIC",
        "email": "Verified@Example.com",
        "email_verified": True,
        "first_name": "Ada",
        "last_name": "Lovelace",
        "name": "Ada Lovelace",
    })
    service = WorkOSProfileService(api_key="synthetic-management-key", http_client=client)
    identity = VerifiedWorkOSIdentity(
        subject="user_01SYNTHETIC", issuer=ISSUER, client_id=CLIENT_ID, session_id=None,
        issued_at=0, expires_at=0, authenticated_at=None, scopes=frozenset(),
    )
    profile = asyncio.run(service.resolve(identity))
    assert profile == TrustedWorkOSProfile(
        email="verified@example.com", email_verified=True,
        first_name="Ada", last_name="Lovelace", name="Ada Lovelace",
    )
    assert profile.display_name == "Ada Lovelace"
    assert client.calls == 1


def test_trusted_profile_from_token_claims_and_missing_email():
    identity = VerifiedWorkOSIdentity(
        subject="user_01SYNTHETIC", issuer=ISSUER, client_id=CLIENT_ID, session_id=None,
        issued_at=0, expires_at=0, authenticated_at=None, scopes=frozenset(),
        email="claim@example.com", email_verified=False, first_name="Claim", last_name="User",
    )
    service = WorkOSProfileService(api_key=None)
    profile = asyncio.run(service.resolve(identity))
    assert profile is not None and profile.email == "claim@example.com"
    assert profile.email_verified is False

    no_email = VerifiedWorkOSIdentity(
        subject="user_02", issuer=ISSUER, client_id=CLIENT_ID, session_id=None,
        issued_at=0, expires_at=0, authenticated_at=None, scopes=frozenset(),
    )
    assert asyncio.run(service.resolve(no_email)) is None


def test_management_profile_failure_is_safe():
    client = FakeProfileClient(error=OSError("network down"))
    service = WorkOSProfileService(api_key="synthetic-management-key", http_client=client)
    identity = VerifiedWorkOSIdentity(
        subject="user_01SYNTHETIC", issuer=ISSUER, client_id=CLIENT_ID, session_id=None,
        issued_at=0, expires_at=0, authenticated_at=None, scopes=frozenset(),
    )
    with pytest.raises(WorkOSVerificationError) as error:
        asyncio.run(service.resolve(identity))
    assert error.value.code == "workos_profile_unavailable"
    assert "network down" not in str(error.value)


def test_password_verification_rejects_missing_hash_for_passwordless_accounts():
    assert verify_password("any-password", None) is False
    assert verify_password("any-password", "") is False


class _Result:
    def __init__(self, value):
        self.value = value

    def scalar_one_or_none(self):
        return self.value


class _Db:
    def __init__(self, value):
        self.value = value

    async def execute(self, _query):
        return _Result(self.value)

    async def rollback(self):
        return None


def _request():
    return Request({
        "type": "http", "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/private", "raw_path": b"/private", "query_string": b"", "headers": [],
        "client": ("127.0.0.1", 1234), "server": ("testserver", 80),
        "app": SimpleNamespace(state=SimpleNamespace()),
    })


def _legacy(user_id):
    return LegacySession(user_id=str(user_id), token_id="token", exp=0, issued_at=int(time.time()))


def _workos(user_id):
    return WorkOSIdentity(
        user_id=str(user_id), workos_subject="subject", workos_session_id=None,
        workos_issuer=ISSUER, workos_client_id=CLIENT_ID, workos_expires_at=0,
    )


@pytest.mark.parametrize("mode", ["legacy", "parallel", "workos"])
def test_unified_authentication_mode_matrix(monkeypatch, mode):
    monkeypatch.setattr(settings, "WORKOS_AUTH_MODE", mode)
    legacy_user = SimpleNamespace(id=uuid4(), role="user", is_active=True)
    workos_user = SimpleNamespace(id=uuid4(), role="user", is_active=True)

    request = _request()
    if mode in {"legacy", "parallel"}:
        user = asyncio.run(
            get_current_authenticated_user(request, _Db(legacy_user), None, _legacy(legacy_user.id))
        )
        assert user is legacy_user
    else:
        with pytest.raises(HTTPException) as error:
            asyncio.run(get_current_authenticated_user(request, _Db(legacy_user), None, _legacy(legacy_user.id)))
        assert error.value.status_code == 401

    if mode in {"workos", "parallel"}:
        user = asyncio.run(
            get_current_authenticated_user(request, _Db(workos_user), _workos(workos_user.id), None)
        )
        assert user is workos_user
    else:
        with pytest.raises(HTTPException):
            asyncio.run(get_current_authenticated_user(request, _Db(workos_user), _workos(workos_user.id), None))


def test_invalid_bearer_token_is_rejected_and_never_falls_back_to_legacy(monkeypatch):
    async def no_client():
        raise AssertionError("JWKS should not be reached for a malformed token")

    monkeypatch.setattr(settings, "WORKOS_AUTH_MODE", "parallel")
    service = WorkOSTokenService(
        client_id=CLIENT_ID,
        issuer=ISSUER,
        jwks_url="https://api.workos.com/sso/jwks/" + CLIENT_ID,
        http_client=SimpleNamespace(get=no_client),
    )
    import app.dependencies as dependencies

    monkeypatch.setattr(dependencies, "_token_service", service)
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="not-a-jwt")
    with pytest.raises(HTTPException) as error:
        asyncio.run(get_current_workos_identity(_request(), _Db(None), credentials))
    assert error.value.status_code == 401
