"""WorkOS account resolution, provisioning and explicit linking endpoints.

These endpoints are called by the Next.js server (server-side BFF/callback)
using the verified WorkOS access token as a Bearer credential.  FastAPI
independently verifies that token; no browser-supplied identity is trusted.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy import select

from app.config import settings
from app.dependencies import (
    DbDep,
    LegacySessionDep,
    bearer_scheme,
    get_token_service,
)
from app.logging_config import log_dependency_failure, log_event
from app.models.user import User
from app.schemas.user import UserRead
from app.services.auth.profile_service import resolve_trusted_profile
from app.services.auth.provisioning import (
    VALID_ROLES,
    ProvisioningError,
    create_linking_intent,
    find_identity_by_subject,
    link_workos_to_existing_user,
    provision_new_user_from_workos,
    resolve_workos_identity,
)
from app.services.auth.token_service import (
    VerifiedWorkOSIdentity,
    WorkOSVerificationError,
)

router = APIRouter(prefix="/auth/workos", tags=["workos-auth"])

LINK_REQUIRED_MESSAGE = (
    "An existing HackTrack account uses this email. Sign in with your current "
    "HackTrack credentials and link your WorkOS identity securely."
)


class LinkCompleteRequest(BaseModel):
    intent: str


def _error(status_code: int, detail: str, code: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"detail": detail, "code": code},
        headers={"Cache-Control": "no-store"},
    )


def _require_workos_enabled() -> None:
    if not settings.workos_enabled:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="WorkOS authentication is not enabled",
        )


async def _verify_bearer(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> VerifiedWorkOSIdentity:
    token = None
    if credentials is not None and credentials.scheme.lower() == "bearer":
        candidate = credentials.credentials
        if candidate and candidate.strip():
            token = candidate.strip()
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    try:
        return await get_token_service().verify_access_token(token)
    except WorkOSVerificationError as error:
        log_dependency_failure(
            "auth.workos.verify",
            "workos",
            error,
            route=request.url.path,
            method=request.method,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired WorkOS session",
        ) from None
    except Exception as error:  # noqa: BLE001 - dependency boundary
        log_dependency_failure(
            "auth.workos.verify",
            "workos",
            error,
            route=request.url.path,
            method=request.method,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication temporarily unavailable",
            headers={"Retry-After": "5"},
        ) from None


@router.post("/resolve")
async def resolve_workos_session(
    request: Request,
    db: DbDep,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Response:
    """Resolve or safely provision the local HackTrack account for a verified token."""
    _require_workos_enabled()
    verified = await _verify_bearer(request, credentials)

    try:
        existing_identity = await find_identity_by_subject(db, "workos", verified.subject)
        if existing_identity is not None:
            user = await resolve_workos_identity(db, verified)
            if user is None:
                return _error(
                    status.HTTP_403_FORBIDDEN,
                    "This HackTrack account is inactive or unavailable.",
                    "workos_account_inactive",
                )
            return JSONResponse(
                status_code=status.HTTP_200_OK,
                content={
                    "status": "authenticated",
                    "user": UserRead.model_validate(user).model_dump(mode="json"),
                },
                headers={"Cache-Control": "no-store"},
            )

        profile = await resolve_trusted_profile(verified)
        if profile is None or not profile.email:
            return _error(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "A verified WorkOS email is required to finish creating your HackTrack account.",
                "workos_profile_unavailable",
            )
        if not profile.email_verified:
            return _error(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "Verify your WorkOS email address before continuing.",
                "workos_email_unverified",
            )

        user = await provision_new_user_from_workos(
            db,
            verified,
            profile.email,
            profile.display_name,
            email_verified=profile.email_verified,
        )
        log_event(
            "WorkOS session resolved to local account",
            operation="workos.session.resolve",
            outcome="provisioned",
            level=30,
        )
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={
                "status": "authenticated",
                "new_account": True,
                "user": UserRead.model_validate(user).model_dump(mode="json"),
            },
            headers={"Cache-Control": "no-store"},
        )
    except WorkOSVerificationError as error:
        log_dependency_failure(
            "auth.workos.profile", "workos", error, route=request.url.path, method=request.method
        )
        return _error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Unable to load your WorkOS profile. Try again shortly.",
            "workos_profile_unavailable",
        )
    except ProvisioningError as error:
        if error.code == "workos_email_claims_existing_account":
            return _error(status.HTTP_409_CONFLICT, LINK_REQUIRED_MESSAGE, "workos_link_required")
        if error.code in {"workos_email_unverified", "workos_profile_unavailable"}:
            return _error(status.HTTP_422_UNPROCESSABLE_ENTITY, str(error), error.code)
        if error.code in {"workos_account_inactive", "workos_invalid_role"}:
            return _error(status.HTTP_403_FORBIDDEN, str(error), error.code)
        return _error(status.HTTP_409_CONFLICT, str(error), error.code)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass
        log_dependency_failure(
            "auth.workos.resolve", "postgresql", error, route=request.url.path, method=request.method
        )
        return _error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Authentication temporarily unavailable",
            "workos_unavailable",
        )


@router.post("/link/start")
async def start_workos_link(
    request: Request,
    response: Response,
    session: LegacySessionDep,
    db: DbDep,
) -> Response:
    """Start explicit linking using a recently reauthenticated legacy session."""
    _require_workos_enabled()

    max_age = settings.WORKOS_LINK_REAUTH_MAX_AGE_SECONDS
    now_ts = datetime.now(timezone.utc).timestamp()
    if session.issued_at <= 0 or now_ts - session.issued_at > max_age:
        return _error(
            status.HTTP_401_UNAUTHORIZED,
            "Sign in with your HackTrack password again before linking WorkOS.",
            "workos_reauth_required",
        )

    try:
        user_uuid = UUID(session.user_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required") from None

    try:
        result = await db.execute(select(User).where(User.id == user_uuid))
        user = result.scalar_one_or_none()
        if user is None or not user.is_active or user.role not in VALID_ROLES:
            return _error(
                status.HTTP_403_FORBIDDEN,
                "This HackTrack account is inactive or unavailable.",
                "linking_account_inactive",
            )
        intent = await create_linking_intent(
            db, user_uuid, ttl_seconds=settings.WORKOS_LINK_INTENT_TTL_SECONDS
        )
    except ProvisioningError:
        return _error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Unable to start account linking. Try again.",
            "linking_unavailable",
        )
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass
        log_dependency_failure(
            "auth.workos.link.start", "postgresql", error, route=request.url.path, method=request.method
        )
        return _error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Unable to start account linking. Try again.",
            "linking_unavailable",
        )

    response.headers["Cache-Control"] = "no-store"
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"intent": intent, "expires_in": settings.WORKOS_LINK_INTENT_TTL_SECONDS},
        headers={"Cache-Control": "no-store"},
    )


@router.post("/link/complete")
async def complete_workos_link(
    request: Request,
    body: LinkCompleteRequest,
    db: DbDep,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Response:
    """Complete explicit linking after WorkOS authentication."""
    _require_workos_enabled()
    verified = await _verify_bearer(request, credentials)

    try:
        user = await link_workos_to_existing_user(db, verified, body.intent)
    except ProvisioningError as error:
        if error.code in {"linking_invalid_intent", "linking_expired_intent"}:
            return _error(status.HTTP_401_UNAUTHORIZED, str(error), error.code)
        if error.code in {"linking_account_inactive", "linking_invalid_role", "linking_account_not_found"}:
            return _error(status.HTTP_403_FORBIDDEN, str(error), error.code)
        if error.code == "linking_unavailable":
            return _error(status.HTTP_503_SERVICE_UNAVAILABLE, str(error), error.code)
        return _error(status.HTTP_409_CONFLICT, str(error), error.code)
    except Exception as error:  # noqa: BLE001 - dependency boundary
        try:
            await db.rollback()
        except Exception:  # noqa: BLE001
            pass
        log_dependency_failure(
            "auth.workos.link.complete", "postgresql", error, route=request.url.path, method=request.method
        )
        return _error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Linking service temporarily unavailable",
            "linking_unavailable",
        )

    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={
            "status": "linked",
            "user": UserRead.model_validate(user).model_dump(mode="json"),
        },
        headers={"Cache-Control": "no-store"},
    )
