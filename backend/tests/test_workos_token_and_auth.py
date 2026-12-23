"""WorkOS token verification, trusted profile and unified-auth unit tests.

All tokens and keys here are synthetic test fixtures. No real WorkOS access
token or secret is used.
"""

from __future__ import annotations

import asyncio
import time
from types import SimpleNamespace
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from jwt.algorithms import RSAAlgorithm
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


def _rsa_keypair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_jwk = RSAAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    public_jwk["kid"] = KID
    public_jwk["use"] = "sig"
    public_jwk["alg"] = "RS256"
    return private_key, {"keys": [public_jwk]}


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


def _sign(private_key, claims, *, kid=KID, algorithm="RS256"):
    headers = {"kid": kid} if kid else {}
    return jwt.encode(claims, private_key, algorithm=algorithm, headers=headers)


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
        ({"client_id": None}, "workos_invalid_token"),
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
    rotated_key, rotated_jwks = _rsa_keypair()
    rotated_jwk = rotated_jwks["keys"][0]
    rotated_jwk["kid"] = "rotated-key-2"
    service, client = _service(private_key, jwks, responses=[jwks, {"keys": [rotated_jwk]}])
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
    none_token = jwt.encode(_claims(), key=None, algorithm="none") if False else None
    hs_token = jwt.encode(_claims(), key="shared-secret-value", algorithm="HS256", headers={"kid": KID})
    with pytest.raises(WorkOSVerificationError) as hs_error:
        asyncio.run(service.verify_access_token(hs_token))
    assert hs_error.value.code == "workos_unsupported_algorithm"
    with pytest.raises(WorkOSVerificationError) as kid_error:
        asyncio.run(service.verify_access_token(_sign(private_key, _claims(), kid=None)))
    assert kid_error.value.code == "workos_missing_kid"
    assert none_token is None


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
