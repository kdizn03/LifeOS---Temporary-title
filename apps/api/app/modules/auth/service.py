from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import ConflictError, NotFoundError, UnauthorizedError
from app.core.logging import get_logger
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    password_needs_rehash,
    verify_dummy_password,
    verify_password,
)
from app.modules.auth.models import Session
from app.modules.auth.schemas import LoginRequest, RegisterRequest
from app.modules.users.models import User, UserSettings

logger = get_logger(__name__)


@dataclass(frozen=True)
class IssuedAuthSession:
    user: User
    settings: UserSettings
    session: Session
    access_token: str
    expires_in: int
    refresh_token: str


class AuthService:
    """Domain service handling registration, login, token rotation, reuse detection & revocation."""

    def __init__(self, db: AsyncSession, settings: Settings) -> None:
        self._db = db
        self._settings = settings

    async def register(
        self,
        *,
        payload: RegisterRequest,
        client_type: Literal["web", "mobile"],
        user_agent: str | None,
        ip_address: str | None,
    ) -> IssuedAuthSession:
        existing = await self._db.execute(select(User).where(User.email == payload.email))
        if existing.scalar_one_or_none() is not None:
            raise ConflictError(
                "An account with this email address already exists.",
                code="EMAIL_ALREADY_EXISTS",
            )

        now = datetime.now(UTC)
        user = User(
            email=payload.email,
            password_hash=hash_password(payload.password),
            full_name=payload.full_name,
            is_active=True,
            email_verified=False,
            last_login_at=now,
        )
        user_settings = UserSettings(user=user)
        self._db.add(user)
        self._db.add(user_settings)

        try:
            await self._db.flush()
        except IntegrityError as exc:
            await self._db.rollback()
            raise ConflictError(
                "An account with this email address already exists.",
                code="EMAIL_ALREADY_EXISTS",
            ) from exc

        issued = await self._create_session_for_user(
            user=user,
            user_settings=user_settings,
            token_family_id=uuid.uuid4(),
            client_type=client_type,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self._db.commit()
        await self._db.refresh(user)
        await self._db.refresh(user_settings)
        await self._db.refresh(issued.session)

        logger.info("user_registered", user_id=str(user.id), client_type=client_type)
        return issued

    async def login(
        self,
        *,
        payload: LoginRequest,
        client_type: Literal["web", "mobile"],
        user_agent: str | None,
        ip_address: str | None,
    ) -> IssuedAuthSession:
        result = await self._db.execute(select(User).where(User.email == payload.email))
        user = result.scalar_one_or_none()

        if user is None:
            verify_dummy_password(payload.password)
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")

        if not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")

        if not user.is_active:
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")

        if password_needs_rehash(user.password_hash):
            user.password_hash = hash_password(payload.password)

        user.last_login_at = datetime.now(UTC)
        user_settings = await self._ensure_settings(user)

        issued = await self._create_session_for_user(
            user=user,
            user_settings=user_settings,
            token_family_id=uuid.uuid4(),
            client_type=client_type,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self._db.commit()
        await self._db.refresh(user)
        await self._db.refresh(user_settings)
        await self._db.refresh(issued.session)

        logger.info("user_logged_in", user_id=str(user.id), client_type=client_type)
        return issued

    async def refresh(
        self,
        *,
        raw_refresh_token: str,
        client_type: Literal["web", "mobile"],
        user_agent: str | None,
        ip_address: str | None,
    ) -> IssuedAuthSession:
        token_hash = hash_refresh_token(raw_refresh_token)
        result = await self._db.execute(
            select(Session).where(Session.refresh_token_hash == token_hash)
        )
        session = result.scalar_one_or_none()
        if session is None:
            raise UnauthorizedError("Invalid refresh token.", code="INVALID_REFRESH_TOKEN")

        now = datetime.now(UTC)

        # Reuse detection: presentation of an already-revoked token compromises the entire family
        if session.revoked_at is not None:
            await self._revoke_token_family(
                token_family_id=session.token_family_id,
                reason="reuse_detected",
                now=now,
            )
            await self._db.commit()
            logger.warning(
                "refresh_token_reuse_detected",
                user_id=str(session.user_id),
                token_family_id=str(session.token_family_id),
                session_id=str(session.id),
            )
            raise UnauthorizedError(
                "Refresh token reuse detected. All sessions in this family have been revoked.",
                code="REFRESH_TOKEN_REUSE_DETECTED",
            )

        if session.expires_at <= now:
            session.revoked_at = now
            session.revocation_reason = "expired"
            await self._db.commit()
            raise UnauthorizedError(
                "Session has expired. Please sign in again.",
                code="SESSION_EXPIRED",
            )

        user_result = await self._db.execute(select(User).where(User.id == session.user_id))
        user = user_result.scalar_one_or_none()
        if user is None or not user.is_active:
            session.revoked_at = now
            session.revocation_reason = "user_inactive"
            await self._db.commit()
            raise UnauthorizedError("User account is inactive.", code="UNAUTHORIZED")

        user_settings = await self._ensure_settings(user)

        issued = await self._create_session_for_user(
            user=user,
            user_settings=user_settings,
            token_family_id=session.token_family_id,
            client_type=client_type,
            user_agent=user_agent or session.user_agent,
            ip_address=ip_address or session.ip_address,
        )
        session.revoked_at = now
        session.revocation_reason = "rotated"
        session.last_used_at = now
        session.replaced_by_session_id = issued.session.id

        await self._db.commit()
        await self._db.refresh(user)
        await self._db.refresh(user_settings)
        await self._db.refresh(issued.session)

        logger.info(
            "session_refreshed",
            user_id=str(user.id),
            old_session_id=str(session.id),
            new_session_id=str(issued.session.id),
        )
        return issued

    async def logout(
        self,
        *,
        session: Session | None = None,
        raw_refresh_token: str | None = None,
    ) -> None:
        now = datetime.now(UTC)
        target = session
        if target is None and raw_refresh_token:
            token_hash = hash_refresh_token(raw_refresh_token)
            result = await self._db.execute(
                select(Session).where(Session.refresh_token_hash == token_hash)
            )
            target = result.scalar_one_or_none()

        if target is not None and target.revoked_at is None:
            target.revoked_at = now
            target.revocation_reason = "logout"
            target.last_used_at = now
            await self._db.commit()
            logger.info(
                "session_logged_out",
                user_id=str(target.user_id),
                session_id=str(target.id),
            )

    async def logout_all(self, *, user_id: uuid.UUID) -> int:
        now = datetime.now(UTC)
        result = await self._db.execute(
            update(Session)
            .where(Session.user_id == user_id, Session.revoked_at.is_(None))
            .values(revoked_at=now, revocation_reason="logout_all", updated_at=now)
        )
        await self._db.commit()
        revoked_count = int(getattr(result, "rowcount", 0) or 0)
        logger.info("all_sessions_revoked", user_id=str(user_id), count=revoked_count)
        return revoked_count

    async def list_active_sessions(self, *, user_id: uuid.UUID) -> list[Session]:
        now = datetime.now(UTC)
        result = await self._db.execute(
            select(Session)
            .where(
                Session.user_id == user_id,
                Session.revoked_at.is_(None),
                Session.expires_at > now,
            )
            .order_by(Session.created_at.desc())
        )
        return list(result.scalars().all())

    async def revoke_user_session(self, *, user_id: uuid.UUID, session_id: uuid.UUID) -> None:
        """Revoke a session strictly scoped to the authenticated user_id."""
        result = await self._db.execute(
            select(Session).where(
                Session.id == session_id,
                Session.user_id == user_id,
            )
        )
        session = result.scalar_one_or_none()
        if session is None:
            raise NotFoundError("Session not found.", code="SESSION_NOT_FOUND")

        if session.revoked_at is None:
            now = datetime.now(UTC)
            session.revoked_at = now
            session.revocation_reason = "revoked_by_user"
            session.updated_at = now
            await self._db.commit()
            logger.info("session_revoked_by_user", user_id=str(user_id), session_id=str(session_id))

    async def _create_session_for_user(
        self,
        *,
        user: User,
        user_settings: UserSettings,
        token_family_id: uuid.UUID,
        client_type: Literal["web", "mobile"],
        user_agent: str | None,
        ip_address: str | None,
    ) -> IssuedAuthSession:
        now = datetime.now(UTC)
        raw_refresh_token = generate_refresh_token()
        session = Session(
            id=uuid.uuid4(),
            user_id=user.id,
            token_family_id=token_family_id,
            refresh_token_hash=hash_refresh_token(raw_refresh_token),
            client_type=client_type,
            user_agent=(user_agent[:512] if user_agent else None),
            ip_address=(ip_address[:64] if ip_address else None),
            expires_at=now + timedelta(days=self._settings.refresh_token_expire_days),
            last_used_at=now,
        )
        self._db.add(session)
        await self._db.flush()

        access_token, expires_in = create_access_token(
            user_id=user.id,
            session_id=session.id,
            settings=self._settings,
        )
        return IssuedAuthSession(
            user=user,
            settings=user_settings,
            session=session,
            access_token=access_token,
            expires_in=expires_in,
            refresh_token=raw_refresh_token,
        )

    async def _revoke_token_family(
        self,
        *,
        token_family_id: uuid.UUID,
        reason: str,
        now: datetime,
    ) -> None:
        await self._db.execute(
            update(Session)
            .where(Session.token_family_id == token_family_id, Session.revoked_at.is_(None))
            .values(revoked_at=now, revocation_reason=reason, updated_at=now)
        )

    async def _ensure_settings(self, user: User) -> UserSettings:
        result = await self._db.execute(
            select(UserSettings).where(UserSettings.user_id == user.id)
        )
        existing = result.scalar_one_or_none()
        if existing is not None:
            return existing
        created = UserSettings(user_id=user.id)
        self._db.add(created)
        await self._db.flush()
        return created
