"""Request-scoped database and cookie-session dependencies.

Supports parallel authentication modes during migration:
- legacy:   local JWT cookie session (existing behaviour)
- workos:   WorkOS bearer-token verification
- parallel: both, with WorkOS bearer taking precedence when present
"""

from dataclasses import dataclass
from typing import Annotated, AsyncGenerator, Optional
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.exceptions import is_database_unavailable
from app.database.session import AsyncSessionLocal
from app.logging_config import log_dependency_failure
from app.models.user import User
from app.models.user_identity import UserIdentity
from app.services.auth.token_service import VerifiedWorkOSIdentity, WorkOSTokenService, WorkOSVerificationError


# Singleton token service for the application lifecycle.
_token_service: Optional[WorkOSTokenService] = None


def get_token_service() -> WorkOSTokenService:
    """Return the shared WorkOS token service instance."""
    global _token_service
    if _token_service is None:
        _token_service = WorkOSTokenService(
            tolerance_seconds=settings.WORKOS_ACCESS_TOKEN_TOLERANCE_SECONDS,
            jwks_cache_ttl_seconds=settings.WORKOS_JWKS_CACHE_TTL_SECONDS,
        )
    return _token_service


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


DbDep = Annotated[AsyncSession, Depends(get_db)]



bearer_scheme = HTTPBearer(auto_error=False)


async def close_token_service() -> None:
    global _token_service
    if _token_service is not None:
        await _token_service.close()
        _token_service = None


def _unauthorized() -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")


def _unavailable() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Authentication temporarily unavailable",
        headers={"Retry-After": "5"},
    )


@dataclass(frozen=True, slots=True)
class LegacySession:
    """Validated legacy cookie session claims."""

    user_id: str
    token_id: str
    exp: int
    issued_at: int = 0


async def _decode_session(request: Request) -> LegacySession | None:
    token = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
        token_id = payload.get("jti")
        raw_exp = payload.get("exp")
        raw_iat = payload.get("iat")
        if (
            not isinstance(user_id, str)
            or not user_id
            or not isinstance(token_id, str)
            or not token_id
            or isinstance(raw_exp, bool)
            or not isinstance(raw_exp, (int, float))
        ):
            return None
        issued_at = int(raw_iat) if isinstance(raw_iat, (int, float)) and not isinstance(raw_iat, bool) else 0
    except jwt.PyJWTError:
        return None

    auth_state = getattr(request.app.state, "auth_state", None)
    if auth_state is None:
        log_dependency_failure(
            "auth.session_revocation_check",
            "auth_state",
            RuntimeError("Auth state backend is not initialized"),
            route=request.url.path,
            method=request.method,
        )
        raise _unavailable()
    try:
        if await auth_state.is_session_revoked(token_id):
            return None
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure(
            "auth.session_revocation_check",
            "auth_state",
            error,
            route=request.url.path,
            method=request.method,
        )
        raise _unavailable() from None
    return LegacySession(user_id=user_id, token_id=token_id, exp=int(raw_exp), issued_at=issued_at)


async def _active_user_id(user_id: str, db: AsyncSession) -> str | None:
    try:
        user_uuid = UUID(user_id)
    except ValueError:
        return None
    result = await db.execute(select(User.id).where(User.id == user_uuid, User.is_active.is_(True)))
    return user_id if result.scalar_one_or_none() is not None else None


async def get_current_legacy_session(request: Request, db: DbDep) -> LegacySession:
    session = await _decode_session(request)
    if not session:
        raise _unauthorized()
    try:
        active_id = await _active_user_id(session.user_id, db)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure(
            "auth.account_lookup", "postgresql", error, route=request.url.path, method=request.method
        )
        raise _unavailable() from None
    if active_id is None:
        raise _unauthorized()
    return session


async def get_current_user_id(request: Request, db: DbDep) -> str:
    return (await get_current_legacy_session(request, db)).user_id


async def get_current_user_id_optional(request: Request, db: DbDep) -> str | None:
    session = await _decode_session(request)
    if not session:
        return None
    try:
        return await _active_user_id(session.user_id, db)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure(
            "auth.account_lookup", "postgresql", error, route=request.url.path, method=request.method
        )
        raise _unavailable() from None


async def get_current_legacy_session_optional(
    request: Request, db: DbDep
) -> LegacySession | None:
    """Optional legacy session: returns None when no valid cookie session exists."""
    session = await _decode_session(request)
    if not session:
        return None
    try:
        active_id = await _active_user_id(session.user_id, db)
    except Exception:  # noqa: BLE001 - dependency boundary
        return None
    if active_id is None:
        return None
    return session


LegacySessionDep = Annotated[LegacySession, Depends(get_current_legacy_session)]
UserIdDep = Annotated[str, Depends(get_current_user_id)]
OptionalUserIdDep = Annotated[str | None, Depends(get_current_user_id_optional)]
OptionalLegacySessionDep = Annotated[LegacySession | None, Depends(get_current_legacy_session_optional)]


@dataclass(frozen=True, slots=True)
class WorkOSIdentity:
    """A verified WorkOS identity resolved to a local HackTrack user.

    Only locally authoritative data is exposed to route handlers.
    """

    user_id: str
    workos_subject: str
    workos_session_id: Optional[str]
    workos_issuer: str
    workos_client_id: str
    workos_expires_at: int


def _extract_bearer_token(
    request: Request, credentials: Optional[HTTPAuthorizationCredentials]
) -> Optional[str]:
    """Extract a bearer token from the Authorization header.

    Never returns the raw token to callers; it is passed directly to the
    token service for verification.
    """
    if credentials is not None and credentials.scheme.lower() == "bearer":
        token = credentials.credentials
        if token and token.strip():
            return token.strip()
    return None


async def get_current_workos_identity(
    request: Request,
    db: DbDep,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> WorkOSIdentity | None:
    """Verify a WorkOS bearer token and resolve it to a local user.

    Returns None when no bearer token is present.  Raises 401/503 when a
    bearer token is present but invalid or the verification backend is
    unavailable.  Never falls through to legacy auth when a WorkOS token
    is supplied but invalid.
    """
    token = _extract_bearer_token(request, credentials)
    if not token:
        return None

    if not settings.workos_enabled:
        raise _unauthorized()

    token_service = get_token_service()
    try:
        verified = await token_service.verify_access_token(token)
    except WorkOSVerificationError as error:
        log_dependency_failure(
            "auth.workos.verify",
            "workos",
            error,
            route=request.url.path,
            method=request.method,
        )
        raise _unauthorized() from None
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure(
            "auth.workos.verify",
            "workos",
            error,
            route=request.url.path,
            method=request.method,
        )
        raise _unavailable() from None

    from app.services.auth.provisioning import resolve_workos_identity

    try:
        user = await resolve_workos_identity(db, verified)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass
        log_dependency_failure(
            "auth.workos.resolve",
            "postgresql",
            error,
            route=request.url.path,
            method=request.method,
        )
        raise _unavailable() from None

    if user is None:
        raise _unauthorized()

    return WorkOSIdentity(
        user_id=str(user.id),
        workos_subject=verified.subject,
        workos_session_id=verified.session_id,
        workos_issuer=verified.issuer,
        workos_client_id=verified.client_id,
        workos_expires_at=verified.expires_at,
    )


async def get_current_authenticated_user(
    request: Request,
    db: DbDep,
    workos: WorkOSIdentity | None = Depends(get_current_workos_identity),
    legacy: LegacySession | None = Depends(get_current_legacy_session_optional),
) -> User:
    """Combined authentication dependency supporting legacy and WorkOS modes.

    Precedence (explicit, no silent fallthrough):
    1. WorkOS bearer token (when present and mode allows it).
    2. Legacy cookie session (when mode allows it).
    3. Unauthorized.

    In ``workos`` mode only WorkOS is accepted.  In ``legacy`` mode only
    legacy is accepted.  In ``parallel`` mode both are accepted with
    WorkOS taking precedence when a bearer token is present.
    """
    mode = settings.workos_mode

    has_workos = workos is not None
    has_legacy = legacy is not None

    if mode == "workos":
        if not has_workos:
            raise _unauthorized()
        user_id = workos.user_id
    elif mode == "legacy":
        if not has_legacy:
            raise _unauthorized()
        user_id = legacy.user_id
    else:  # parallel
        if has_workos:
            user_id = workos.user_id
        elif has_legacy:
            user_id = legacy.user_id
        else:
            raise _unauthorized()

    try:
        user_uuid = UUID(user_id)
    except ValueError:
        raise _unauthorized() from None

    try:
        result = await db.execute(select(User).where(User.id == user_uuid))
        user = result.scalar_one_or_none()
    except Exception as error:  # noqa: BLE001 - dependency boundary
        if not is_database_unavailable(error):
            raise
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass
        log_dependency_failure(
            "auth.account_lookup", "postgresql", error,
            route=request.url.path, method=request.method,
        )
        raise _unavailable() from None

    if user is None or not user.is_active:
        raise _unauthorized()
    if user.role not in {"user", "admin", "super_admin"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    return user


async def get_optional_authenticated_user(
    request: Request,
    db: DbDep,
    workos: WorkOSIdentity | None = Depends(get_current_workos_identity),
    legacy: LegacySession | None = Depends(get_current_legacy_session_optional),
) -> User | None:
    """Optional combined authentication for routes that also serve anonymous users.

    An invalid supplied bearer token still fails authentication; it never falls
    back silently to a legacy cookie.  A missing or inactive user resolves to None.
    """
    mode = settings.workos_mode
    if mode == "workos":
        user_id = workos.user_id if workos is not None else None
    elif mode == "legacy":
        user_id = legacy.user_id if legacy is not None else None
    else:  # parallel
        if workos is not None:
            user_id = workos.user_id
        elif legacy is not None:
            user_id = legacy.user_id
        else:
            user_id = None
    if not user_id:
        return None
    try:
        user_uuid = UUID(user_id)
    except ValueError:
        return None
    try:
        result = await db.execute(select(User).where(User.id == user_uuid))
        user = result.scalar_one_or_none()
    except Exception as error:  # noqa: BLE001 - dependency boundary
        if not is_database_unavailable(error):
            raise
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass
        log_dependency_failure(
            "auth.optional_account_lookup", "postgresql", error,
            route=request.url.path, method=request.method,
        )
        raise _unavailable() from None
    if user is None or not user.is_active or user.role not in {"user", "admin", "super_admin"}:
        return None
    return user


# --- Dependency aliases ---

WorkOSIdentityDep = Annotated[WorkOSIdentity | None, Depends(get_current_workos_identity)]
AuthenticatedUserDep = Annotated[User, Depends(get_current_authenticated_user)]
OptionalAuthenticatedUserDep = Annotated[
    User | None, Depends(get_optional_authenticated_user)
]
