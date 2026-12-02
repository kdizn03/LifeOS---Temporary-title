from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.modules.auth.dependencies import get_current_user
from app.modules.users.models import User
from app.modules.users.schemas import (
    UpdateProfileRequest,
    UpdateUserSettingsRequest,
    UserProfileResponse,
    UserSettingsResponse,
    UserWithSettingsResponse,
)
from app.modules.users.service import UserService

router = APIRouter(prefix="/users", tags=["Users & Settings"])


@router.get(
    "/me",
    response_model=UserWithSettingsResponse,
    summary="Retrieve current authenticated user's profile and settings",
)
async def get_current_user_profile(
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> UserWithSettingsResponse:
    service = UserService(db=db)
    user_settings = await service.ensure_user_settings(current_user.id)
    return UserWithSettingsResponse(
        user=UserProfileResponse.model_validate(current_user),
        settings=UserSettingsResponse.model_validate(user_settings),
    )


@router.patch(
    "/me",
    response_model=UserProfileResponse,
    summary="Update current authenticated user's profile",
)
async def update_current_user_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> UserProfileResponse:
    service = UserService(db=db)
    updated = await service.update_profile(user=current_user, payload=payload)
    return UserProfileResponse.model_validate(updated)


@router.get(
    "/me/settings",
    response_model=UserSettingsResponse,
    summary="Retrieve current authenticated user's preferences",
)
async def get_current_user_settings(
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> UserSettingsResponse:
    service = UserService(db=db)
    user_settings = await service.ensure_user_settings(current_user.id)
    return UserSettingsResponse.model_validate(user_settings)


@router.patch(
    "/me/settings",
    response_model=UserSettingsResponse,
    summary="Update current authenticated user's preferences",
)
async def update_current_user_settings(
    payload: UpdateUserSettingsRequest,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> UserSettingsResponse:
    service = UserService(db=db)
    updated = await service.update_settings(user_id=current_user.id, payload=payload)
    return UserSettingsResponse.model_validate(updated)
