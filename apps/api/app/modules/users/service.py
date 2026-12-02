from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.users.models import User, UserSettings
from app.modules.users.schemas import UpdateProfileRequest, UpdateUserSettingsRequest


class UserService:
    """Domain service for authenticated user profile and preferences management."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def ensure_user_settings(self, user_id: uuid.UUID) -> UserSettings:
        result = await self._db.execute(
            select(UserSettings).where(UserSettings.user_id == user_id)
        )
        settings = result.scalar_one_or_none()
        if settings is None:
            settings = UserSettings(user_id=user_id)
            self._db.add(settings)
            await self._db.commit()
            await self._db.refresh(settings)
        return settings

    async def update_profile(self, *, user: User, payload: UpdateProfileRequest) -> User:
        fields = payload.model_fields_set
        if "full_name" in fields and payload.full_name is not None:
            user.full_name = payload.full_name
        if "avatar_url" in fields:
            user.avatar_url = payload.avatar_url
        user.updated_at = datetime.now(UTC)
        self._db.add(user)
        await self._db.commit()
        await self._db.refresh(user)
        return user

    async def update_settings(
        self,
        *,
        user_id: uuid.UUID,
        payload: UpdateUserSettingsRequest,
    ) -> UserSettings:
        settings = await self.ensure_user_settings(user_id)
        fields = payload.model_fields_set
        if "theme_mode" in fields and payload.theme_mode is not None:
            settings.theme_mode = payload.theme_mode
        if "timezone" in fields and payload.timezone is not None:
            settings.timezone = payload.timezone
        if "locale" in fields and payload.locale is not None:
            settings.locale = payload.locale
        if "week_starts_on" in fields and payload.week_starts_on is not None:
            settings.week_starts_on = payload.week_starts_on
        if (
            "email_notifications_enabled" in fields
            and payload.email_notifications_enabled is not None
        ):
            settings.email_notifications_enabled = payload.email_notifications_enabled
        if (
            "push_notifications_enabled" in fields
            and payload.push_notifications_enabled is not None
        ):
            settings.push_notifications_enabled = payload.push_notifications_enabled

        settings.updated_at = datetime.now(UTC)
        self._db.add(settings)
        await self._db.commit()
        await self._db.refresh(settings)
        return settings
