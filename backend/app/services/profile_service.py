"""Self-service profile update rules."""

from app.models.user import User

ALLOWED_PROFILE_FIELDS = frozenset({
    "name", "college", "bio", "skills", "avatar_url", "city", "github_url", "linkedin_url",
})


def apply_profile_updates(user: User, updates: dict) -> bool:
    """Apply allowlisted changes in memory. Return True only when a value changed."""
    changed = False
    for field, value in updates.items():
        if field not in ALLOWED_PROFILE_FIELDS:
            raise ValueError(f"Profile field is not allowed: {field}")
        if getattr(user, field) != value:
            setattr(user, field, value)
            changed = True
    return changed
