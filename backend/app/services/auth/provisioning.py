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

import secrets
from datetime import datetime, timezone, timedelta
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.permissions import ROLE_USER
from app.logging_config import log_event
from app.models.user import User
from app.models.user_identity import UserIdentity
from app.services.auth.token_service import VerifiedWorkOSIdentity


# One-time linking intents: intent_id -> {user_id, workos_subject, expires_at}
_linking_intents: dict[str, dict] = {}


def new_linking_intent(user_id: str, workos_subject: str, ttl_seconds: int = 300) -> str:
    """Create a one-time account-linking intent bound to both identities."""
    intent_id = secrets.token_urlsafe(32)
    _linking_intents[intent_id] = {
        "user_id": user_id,
        "workos_subject": workos_subject,
        "expires_at": datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds),
        "consumed": False,
    }
    return intent_id


def consume_linking_intent(intent_id: str) -> dict | None:
    """Consume a one-time linking intent (replay protection). Returns None if invalid/expired."""
    intent = _linking_intents.get(intent_id)
    if intent is None or intent["consumed"]:
        return None
    if datetime.now(timezone.utc) > intent["expires_at"]:
        _linking_intents.pop(intent_id, None)
        return None
    intent["consumed"] = True
    return intent


class ProvisioningError(Exception):
    """Raised when provisioning or linking cannot be completed safely."""

    def __init__(self, message: str, *, code: str = "provisioning_failed"):
        super().__init__(message)
        self.code = code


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


async def provision_new_user_from_workos(
    db: AsyncSession,
    workos_identity: VerifiedWorkOSIdentity,
    profile_email: str | None,
    profile_name: str | None,
) -> User:
    """Provision a new local user from a verified WorkOS identity.

    Requirements:
    - Independent WorkOS identity verification already performed by caller.
    - Profile email/name come from a trusted source (token claims or
      WorkOS User Management API), never from the browser.
    - Normalizes email, creates user + identity mapping atomically.
    - Default role is ``user``; never admin/super_admin.
    - Idempotent: if the identity already exists, returns the linked user.
    - Failed transaction leaves no orphaned user or identity.
    """
    provider = "workos"
    provider_subject = workos_identity.subject

    # Idempotency: identity already mapped.
    existing = await find_identity_by_subject(db, provider, provider_subject)
    if existing is not None:
        result = await db.execute(select(User).where(User.id == existing.user_id))
        user = result.scalar_one_or_none()
        if user is not None:
            existing.last_authenticated_at = datetime.now(timezone.utc)
            await db.commit()
            return user

    # Email conflict check: does a local account already own this email?
    if profile_email:
        conflicting_user = await find_user_by_email_normalized(db, profile_email)
        if conflicting_user is not None:
            raise ProvisioningError(
                "A HackTrack account with this email already exists. Use explicit account linking.",
                code="workos_email_claims_existing_account",
            )

    normalized_email = profile_email.strip().lower() if profile_email else None

    user = User(
        id=uuid4(),
        name=profile_name or "WorkOS User",
        email=normalized_email or f"workos-{provider_subject}@workos.local",
        hashed_password="",
        skills=[],
        role=ROLE_USER,
        is_active=True,
        is_verified=bool(profile_email),
    )
    db.add(user)

    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        existing = await find_user_by_email_normalized(db, normalized_email) if normalized_email else None
        if existing is not None:
            raise ProvisioningError(
                "A HackTrack account with this email already exists.",
                code="workos_email_claims_existing_account",
            )
        raise

    identity = UserIdentity(
        user_id=user.id,
        provider=provider,
        provider_subject=provider_subject,
        last_authenticated_at=datetime.now(timezone.utc),
    )
    db.add(identity)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        existing_identity = await find_identity_by_subject(db, provider, provider_subject)
        if existing_identity is not None:
            result = await db.execute(select(User).where(User.id == existing_identity.user_id))
            mapped_user = result.scalar_one_or_none()
            if mapped_user is not None:
                return mapped_user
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


async def link_workos_to_existing_user(
    db: AsyncSession,
    user_id: UUID,
    workos_identity: VerifiedWorkOSIdentity,
    linking_intent_id: str,
) -> User:
    """Link a verified WorkOS identity to an existing local user.

    Requires a valid one-time linking intent bound to both identities.
    Rejects if:
    - The WorkOS subject is already linked to another local user (case D).
    - The local user already has a different WorkOS identity.
    - The intent is missing, expired, or already consumed.
    """
    intent = consume_linking_intent(linking_intent_id)
    if intent is None:
        raise ProvisioningError(
            "Invalid or expired linking intent.",
            code="linking_invalid_intent",
        )
    if intent["user_id"] != str(user_id):
        raise ProvisioningError(
            "Linking intent is not bound to this local user.",
            code="linking_user_mismatch",
        )
    if intent["workos_subject"] != workos_identity.subject:
        raise ProvisioningError(
            "Linking intent is not bound to this WorkOS identity.",
            code="linking_subject_mismatch",
        )

    provider = "workos"
    provider_subject = workos_identity.subject

    # Case D: WorkOS subject already linked to a *different* local user.
    existing_identity = await find_identity_by_subject(db, provider, provider_subject)
    if existing_identity is not None and existing_identity.user_id != user_id:
        raise ProvisioningError(
            "This WorkOS identity is already linked to another HackTrack account.",
            code="linking_subject_already_linked",
        )

    # Case B: local user already has a *different* WorkOS identity.
    result = await db.execute(
        select(UserIdentity).where(
            UserIdentity.user_id == user_id,
            UserIdentity.provider == provider,
        )
    )
    existing_user_identity = result.scalar_one_or_none()
    if existing_user_identity is not None and existing_user_identity.provider_subject != provider_subject:
        raise ProvisioningError(
            "This account already has a different WorkOS identity linked.",
            code="linking_user_alternate_identity",
        )

    if existing_user_identity is not None:
        # Same identity already mapped: refresh timestamp, idempotent.
        existing_user_identity.last_authenticated_at = datetime.now(timezone.utc)
        await db.commit()
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if user is None:
            raise ProvisioningError("Local user not found.", code="linking_user_not_found")
        return user

    identity = UserIdentity(
        user_id=user_id,
        provider=provider,
        provider_subject=provider_subject,
        last_authenticated_at=datetime.now(timezone.utc),
    )
    db.add(identity)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise ProvisioningError(
            "Identity mapping conflict. Please try again.",
            code="linking_conflict",
        ) from None

    log_event(
        "WorkOS identity linked to existing local user",
        operation="workos.link",
        outcome="ok",
        level=30,
    )
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise ProvisioningError("Local user not found after linking.", code="linking_user_not_found")
    return user


async def resolve_workos_identity(
    db: AsyncSession, workos_identity: VerifiedWorkOSIdentity
) -> User | None:
    """Resolve a verified WorkOS identity to a local user, if mapped.

    Returns None when the WorkOS subject is not mapped to any local account.
    Does not provision.  Does not auto-link by email.
    """
    identity = await find_identity_by_subject(db, "workos", workos_identity.subject)
    if identity is None:
        return None
    result = await db.execute(select(User).where(User.id == identity.user_id))
    user = result.scalar_one_or_none()
    if user is None:
        return None
    if not user.is_active:
        return None
    if user.role not in {"user", "admin", "super_admin"}:
        return None
    identity.last_authenticated_at = datetime.now(timezone.utc)
    await db.commit()
    return user