from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.modules.auth.models import Session
from app.modules.users.models import User

_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedContext:
    user: User
    session: Session


async def get_auth_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> AuthenticatedContext:
    """Validate Bearer JWT and verify the backing session is active and belongs to the user."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise UnauthorizedError("Missing bearer authentication credentials.", code="UNAUTHORIZED")

    claims = decode_access_token(credentials.credentials, settings=settings)

    session_result = await db.execute(select(Session).where(Session.id == claims.session_id))
    session = session_result.scalar_one_or_none()
    now = datetime.now(UTC)

    if (
        session is None
        or session.user_id != claims.user_id
        or session.revoked_at is not None
        or session.expires_at <= now
    ):
        raise UnauthorizedError(
            "Session is no longer valid. Please sign in again.",
            code="SESSION_REVOKED",
        )

    user_result = await db.execute(select(User).where(User.id == claims.user_id))
    user = user_result.scalar_one_or_none()
    if user is None or not user.is_active:
        raise UnauthorizedError("User account is inactive or unavailable.", code="UNAUTHORIZED")

    return AuthenticatedContext(user=user, session=session)


async def get_current_user(
    auth_ctx: AuthenticatedContext = Depends(get_auth_context),  # noqa: B008
) -> User:
    """Return the authenticated User derived strictly from validated server-side credentials."""
    return auth_ctx.user
