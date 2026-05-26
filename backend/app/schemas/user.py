"""
HackTrack Backend — Pydantic Schemas for Auth & Users
"""

import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ─── Auth ──────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds


# ─── User ──────────────────────────────────────────────────────

class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    college: str | None = None
    avatar_url: str | None = None
    bio: str | None = None
    skills: list[str] = []
    talent_percentile: float | None = None
    resume_score: int | None = None
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime


class UserUpdate(BaseModel):
    name: str | None = None
    college: str | None = None
    bio: str | None = None
    skills: list[str] | None = None
    avatar_url: str | None = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead
