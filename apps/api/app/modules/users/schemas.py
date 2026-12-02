from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    theme_mode: Literal["light", "dark", "system"]
    timezone: str
    locale: str
    week_starts_on: int
    email_notifications_enabled: bool
    push_notifications_enabled: bool
    created_at: datetime
    updated_at: datetime


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str
    avatar_url: str | None
    is_active: bool
    email_verified: bool
    last_login_at: datetime | None
    created_at: datetime
    updated_at: datetime


class UserWithSettingsResponse(BaseModel):
    user: UserProfileResponse
    settings: UserSettingsResponse


class UpdateProfileRequest(BaseModel):
    """Profile fields an authenticated user is permitted to update for themselves."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Full name cannot be blank.")
        return cleaned

    @field_validator("avatar_url")
    @classmethod
    def validate_avatar_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if cleaned == "":
            return None
        if not (cleaned.startswith("https://") or cleaned.startswith("http://")):
            raise ValueError("Avatar URL must start with http:// or https://.")
        return cleaned


class UpdateUserSettingsRequest(BaseModel):
    """Preference fields an authenticated user is permitted to update for themselves."""

    model_config = ConfigDict(extra="forbid")

    theme_mode: Literal["light", "dark", "system"] | None = None
    timezone: str | None = Field(default=None, min_length=1, max_length=64)
    locale: str | None = Field(default=None, min_length=2, max_length=16)
    week_starts_on: int | None = Field(default=None, ge=0, le=6)
    email_notifications_enabled: bool | None = None
    push_notifications_enabled: bool | None = None

    @field_validator("timezone", "locale")
    @classmethod
    def strip_non_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Value cannot be blank.")
        return cleaned
