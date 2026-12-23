"""HackTrack Backend — Pydantic schemas for authentication, users and administration."""

import uuid
from datetime import datetime
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator


# ─── Auth ──────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: SecretStr

    @field_validator("email", mode="after")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: SecretStr

    @field_validator("name", mode="after")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Name must contain at least 2 non-space characters")
        return cleaned

    @field_validator("email", mode="after")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


# ─── User ──────────────────────────────────────────────────────

class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    college: str | None = None
    city: str | None = None
    avatar_url: str | None = None
    bio: str | None = None
    github_url: str | None = None
    linkedin_url: str | None = None
    skills: list[str] = []
    talent_percentile: float | None = None
    resume_score: int | None = None
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime


_PROFILE_TEXT_LIMITS = {"college": 255, "bio": 2000, "city": 120}
_PROFILE_URL_LIMIT = 2048
_PROFILE_SKILLS_LIMIT = 50
_PROFILE_SKILL_LENGTH = 50


class UserUpdate(BaseModel):
    """Allowlisted self-service profile fields. Unknown and privileged fields are rejected."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    college: str | None = None
    bio: str | None = None
    skills: list[str] | None = None
    avatar_url: str | None = None
    city: str | None = None
    github_url: str | None = None
    linkedin_url: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value):
        if value is None:
            raise ValueError("Name cannot be null")
        if not isinstance(value, str):
            raise ValueError("Name must be a string")
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Name must contain at least 2 non-space characters")
        if len(cleaned) > 100:
            raise ValueError("Name must be at most 100 characters")
        return cleaned

    @field_validator("college", "bio", "city", mode="before")
    @classmethod
    def validate_optional_text(cls, value, info):
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError(f"{info.field_name} must be a string")
        cleaned = value.strip()
        if not cleaned:
            return None
        if info.field_name in {"college", "city"}:
            cleaned = " ".join(cleaned.split())
        limit = _PROFILE_TEXT_LIMITS[info.field_name]
        if len(cleaned) > limit:
            raise ValueError(f"{info.field_name} must be at most {limit} characters")
        return cleaned

    @field_validator("avatar_url", "github_url", "linkedin_url", mode="before")
    @classmethod
    def validate_profile_url(cls, value, info):
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError(f"{info.field_name} must be a string")
        cleaned = value.strip()
        if not cleaned:
            return None
        if len(cleaned) > _PROFILE_URL_LIMIT:
            raise ValueError(f"{info.field_name} must be at most {_PROFILE_URL_LIMIT} characters")
        if any(character.isspace() for character in cleaned):
            raise ValueError(f"{info.field_name} must be a valid http or https URL")
        try:
            parsed = urlsplit(cleaned)
        except ValueError:
            raise ValueError(f"{info.field_name} must be a valid http or https URL") from None
        if parsed.scheme.lower() not in {"http", "https"} or not parsed.hostname:
            raise ValueError(f"{info.field_name} must be a valid http or https URL")
        if parsed.username or parsed.password:
            raise ValueError(f"{info.field_name} must not include credentials")
        return cleaned

    @field_validator("skills", mode="before")
    @classmethod
    def validate_skills(cls, value):
        if value is None:
            return []
        if not isinstance(value, list):
            raise ValueError("Skills must be a list of strings")
        if len(value) > _PROFILE_SKILLS_LIMIT:
            raise ValueError(f"Skills must contain at most {_PROFILE_SKILLS_LIMIT} items")
        cleaned: list[str] = []
        seen: set[str] = set()
        for item in value:
            if not isinstance(item, str):
                raise ValueError("Each skill must be a string")
            text = " ".join(item.split())
            if not text:
                raise ValueError("Skills must not contain empty values")
            if len(text) > _PROFILE_SKILL_LENGTH:
                raise ValueError(f"Each skill must be at most {_PROFILE_SKILL_LENGTH} characters")
            key = text.casefold()
            if key not in seen:
                seen.add(key)
                cleaned.append(text)
        return cleaned


class AuthResponse(BaseModel):
    user: UserRead
    csrf_token: str


class AdminUserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    role: Literal["user", "admin", "super_admin"]
    is_active: bool
    is_verified: bool
    created_at: datetime


class AdminUserList(BaseModel):
    data: list[AdminUserRead]
    total: int
    page: int
    limit: int
    has_next: bool
