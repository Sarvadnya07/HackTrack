"""Secure WorkOS identity provisioning and account linking.

Implements explicit separation between:
A. A completely new WorkOS identity (provision a new local user).
B. An existing HackTrack user linking a verified WorkOS identity.
C. A WorkOS identity whose email matches an unlinked HackTrack account
   (never auto-linked; requires explicit linking flow).
D. A WorkOS identity already mapped to another local user (rejected).

Local HackTrack RBAC remains authoritative.  WorkOS organization roles are
never treated as HackTrack roles.
"""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.logging_config import log_event
from app.models.user import User
from app.models.user_identity import UserIdentity
from app.models.workos_linking_intent import WorkOSLinkingIntent
from app.services.auth.token_service import VerifiedWorkOSIdentity

VALID_ROLES = frozenset({"user", "admin", "super_admin"})
_PROVIDER = "workos"
_LINK_INTENT_DEFAULT_TTL = 300


class ProvisioningError(Exception):
    """Raised when provisioning or linking cannot be completed safely."""

    def __init__(self, message: str, *, code: str = "provisioning_failed"):
        super().__init__(message)
        self.code = code


def _hash_linking_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def find_identity_by_subject(
    db: AsyncSession, provider: str, provider_subject: str
) -> UserIdentity | None:
    """Look up an identity mapping by provider + provider_subject."""
    result = await db.execute(
        select(UserIdentity).where(
            UserIdentity.provider == provider,
            UserIdentity.provider_subject == provider_subject,
        )
    )
    return result.scalar_one_or_none()


async def find_user_by_email_normalized(db: AsyncSession, email: str) -> User | None:
    """Look up a local user by normalized (trimmed, lowercased) email."""
    normalized = email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized).limit(1))
    return result.scalar_one_or_none()


async def _load_user(db: AsyncSession, user_id: UUID) -> User | None:
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


def _ensure_user_can_authenticate(user: User | None, *, code_prefix: str = "workos") -> User:
    if user is None:
        raise ProvisioningError(
            "The local HackTrack account could not be resolved.",
            code=f"{code_prefix}_account_not_found",
        )
    if not user.is_active:
        raise ProvisioningError(
            "This HackTrack account is inactive or unavailable.",
            code=f"{code_prefix}_account_inactive",
        )
    if user.role not in VALID_ROLES:
        raise ProvisioningError(
            "This HackTrack account has an invalid role.",
            code=f"{code_prefix}_invalid_role",
        )
    return user


def _normalize_email(email: str | None) -> str | None:
    if not email or not isinstance(email, str):
        return None
    normalized = email.strip().lower()
    if not normalized or "@" not in normalized or len(normalized) > 254:
        return None
    local, _, domain = normalized.partition("@")
    if not local or not domain or "." not in domain or any(ch.isspace() for ch in normalized):
        return None
    return normalized


# ─── Persistent linking intents ────────────────────────────────────


async def create_linking_intent(
    db: AsyncSession,
    user_id: UUID,
    ttl_seconds: int = _LINK_INTENT_DEFAULT_TTL,
) -> str:
    """Create a short-lived, one-time linking intent bound to a local user.

    Returns the raw intent token exactly once.  Only its hash is persisted.
    """
    ttl = max(30, min(int(ttl_seconds), 1800))
    raw_token = secrets.token_urlsafe(32)
    intent = WorkOSLinkingIntent(
        id=uuid4(),
        user_id=user_id,
        token_hash=_hash_linking_token(raw_token),
        expires_at=_now() + timedelta(seconds=ttl),
    )
    db.add(intent)
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        raise ProvisioningError(
            "Unable to start account linking. Try again.",
            code="linking_unavailable",
        ) from None
    log_event(
        "WorkOS linking intent created",
        operation="workos.link.intent",
        outcome="ok",
        level=20,
    )
    return raw_token


# ─── New user provisioning ─────────────────────────────────────────


async def provision_new_user_from_workos(
    db: AsyncSession,
    workos_identity: VerifiedWorkOSIdentity,
    profile_email: str | None,
    profile_name: str | None,
    *,
    email_verified: bool = False,
) -> User:
    """Provision a new local user from a verified WorkOS identity.

    Requirements:
    - Independent WorkOS identity verification already performed by caller.
    - Profile email/name come from a trusted source (verified token claims or
      WorkOS User Management API), never from the browser.
    - Requires a present, verified email; never invents a placeholder email.
    - Normalizes email, creates user + identity mapping atomically.
    - Default role is ``user``; never admin/super_admin.
    - Idempotent: if the identity already exists, returns the linked user.
    """
    provider_subject = workos_identity.subject

    # Idempotency: identity already mapped.
    existing = await find_identity_by_subject(db, _PROVIDER, provider_subject)
    if existing is not None:
        user = _ensure_user_can_authenticate(await _load_user(db, existing.user_id))
        existing.last_authenticated_at = _now()
        await db.commit()
        return user

    if not profile_email or not profile_email.strip():
        raise ProvisioningError(
            "A verified WorkOS email is required to create a HackTrack account.",
            code="workos_profile_unavailable",
        )
    if not email_verified:
        raise ProvisioningError(
            "Verify your WorkOS email address before continuing.",
            code="workos_email_unverified",
        )
    normalized_email = _normalize_email(profile_email)
    if normalized_email is None:
        raise ProvisioningError(
            "The WorkOS email address is not valid for a HackTrack account.",
            code="workos_profile_unavailable",
        )

    # Email conflict check: an existing local account owns this email.
    conflicting_user = await find_user_by_email_normalized(db, normalized_email)
    if conflicting_user is not None:
        raise ProvisioningError(
            "An existing HackTrack account uses this email. Sign in with your current HackTrack credentials and link your WorkOS identity securely.",
            code="workos_email_claims_existing_account",
        )

    display_name = (profile_name or "").strip() or "WorkOS User"
    user = User(
        id=uuid4(),
        name=display_name,
        email=normalized_email,
        hashed_password=None,
        skills=[],
        role="user",
        is_active=True,
        is_verified=True,
    )
    db.add(user)

    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        existing_identity = await find_identity_by_subject(db, _PROVIDER, provider_subject)
        if existing_identity is not None:
            mapped_user = await _load_user(db, existing_identity.user_id)
            if mapped_user is not None:
                return _ensure_user_can_authenticate(mapped_user)
        raise ProvisioningError(
            "An existing HackTrack account uses this email. Sign in with your current HackTrack credentials and link your WorkOS identity securely.",
            code="workos_email_claims_existing_account",
        ) from None
    except Exception:
        await db.rollback()
        raise

    identity = UserIdentity(
        user_id=user.id,
        provider=_PROVIDER,
        provider_subject=provider_subject,
        last_authenticated_at=_now(),
    )
    db.add(identity)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        existing_identity = await find_identity_by_subject(db, _PROVIDER, provider_subject)
        if existing_identity is not None:
            mapped_user = await _load_user(db, existing_identity.user_id)
            if mapped_user is not None:
                return _ensure_user_can_authenticate(mapped_user)
        raise ProvisioningError(
            "Identity mapping conflict. Please try again.",
            code="workos_identity_conflict",
        ) from None

    log_event(
        "New user provisioned from WorkOS identity",
        operation="workos.provision",
        outcome="ok",
        level=30,
    )
    return user


async def resolve_workos_identity(
    db: AsyncSession, workos_identity: VerifiedWorkOSIdentity
) -> User | None:
    """Resolve a verified WorkOS identity to a local user, if mapped.

    Returns None when the WorkOS subject is not mapped to any local account.
    Does not provision.  Does not auto-link by email.
    """
    identity = await find_identity_by_subject(db, _PROVIDER, workos_identity.subject)
    if identity is None:
        return None
    user = await _load_user(db, identity.user_id)
    if user is None or not user.is_active or user.role not in VALID_ROLES:
        return None
    identity.last_authenticated_at = _now()
    await db.commit()
    return user


# ─── Explicit account linking ──────────────────────────────────────


async def link_workos_to_existing_user(
    db: AsyncSession,
    workos_identity: VerifiedWorkOSIdentity,
    linking_intent_id: str,
) -> User:
    """Link a verified WorkOS identity to an existing local user.

    The intent row is locked and consumed atomically in a single transaction.
    Rejects if:
    - The intent is missing, expired, or already consumed (replay).
    - The local account is inactive or has an invalid role.
    - The WorkOS subject is already linked to another local user (case D).
    - The local user already has a different WorkOS identity.
    """
    if not linking_intent_id or not isinstance(linking_intent_id, str):
        raise ProvisioningError(
            "Invalid or expired linking intent.",
            code="linking_invalid_intent",
        )

    token_hash = _hash_linking_token(linking_intent_id)
    try:
        result = await db.execute(
            select(WorkOSLinkingIntent)
            .where(WorkOSLinkingIntent.token_hash == token_hash)
            .with_for_update()
        )
        intent = result.scalar_one_or_none()
    except Exception:
        await db.rollback()
        raise ProvisioningError(
            "Linking service temporarily unavailable.",
            code="linking_unavailable",
        ) from None

    if intent is None or intent.consumed_at is not None:
        raise ProvisioningError(
            "Invalid or expired linking intent.",
            code="linking_invalid_intent",
        )
    now = _now()
    expires_at = intent.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if now >= expires_at:
        raise ProvisioningError(
            "Linking intent has expired. Start linking again.",
            code="linking_expired_intent",
        )

    provider_subject = workos_identity.subject

    # Case D: WorkOS subject already linked to a *different* local user.
    existing_identity = await find_identity_by_subject(db, _PROVIDER, provider_subject)
    if existing_identity is not None and existing_identity.user_id != intent.user_id:
        raise ProvisioningError(
            "This WorkOS identity is already linked to another HackTrack account.",
            code="linking_subject_already_linked",
        )

    user = _ensure_user_can_authenticate(
        await _load_user(db, intent.user_id), code_prefix="linking"
    )

    result = await db.execute(
        select(UserIdentity).where(
            UserIdentity.user_id == intent.user_id,
            UserIdentity.provider == _PROVIDER,
        )
    )
    existing_user_identity = result.scalar_one_or_none()
    if existing_user_identity is not None:
        if existing_user_identity.provider_subject != provider_subject:
            raise ProvisioningError(
                "This account already has a different WorkOS identity linked.",
                code="linking_user_alternate_identity",
            )
        # Same identity already mapped: consume the intent idempotently.
        existing_user_identity.last_authenticated_at = now
        intent.workos_subject = provider_subject
        intent.consumed_at = now
        try:
            await db.commit()
        except Exception:
            await db.rollback()
            raise ProvisioningError(
                "Linking service temporarily unavailable.",
                code="linking_unavailable",
            ) from None
        return user

    intent.workos_subject = provider_subject
    intent.consumed_at = now
    identity = UserIdentity(
        user_id=intent.user_id,
        provider=_PROVIDER,
        provider_subject=provider_subject,
        last_authenticated_at=now,
    )
    db.add(identity)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise ProvisioningError(
            "This identity is already linked or the account was changed. Try again.",
            code="linking_conflict",
        ) from None
    except Exception:
        await db.rollback()
        raise ProvisioningError(
            "Linking service temporarily unavailable.",
            code="linking_unavailable",
        ) from None

    log_event(
        "WorkOS identity linked to existing local user",
        operation="workos.link",
        outcome="ok",
        level=30,
    )
    return user
