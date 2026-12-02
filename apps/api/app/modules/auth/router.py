from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedError
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.db.session import get_db
from app.modules.auth.cookies import (
    clear_web_auth_cookies,
    resolve_client_type,
    set_web_auth_cookies,
    verify_csrf_for_cookie_request,
)
from app.modules.auth.dependencies import AuthenticatedContext, get_auth_context
from app.modules.auth.schemas import (
    AuthTokenResponse,
    CurrentAuthResponse,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    SessionInfoResponse,
    SessionListResponse,
)
from app.modules.auth.service import AuthService
from app.modules.users.schemas import UserProfileResponse, UserSettingsResponse
from app.modules.users.service import UserService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new LifeOS account",
)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> AuthTokenResponse:
    client_ip = get_client_ip(request)
    await enforce_rate_limit(
        scope="auth:register",
        identifier=client_ip,
        max_requests=settings.auth_rate_limit_register_max,
        window_seconds=settings.auth_rate_limit_window_seconds,
        settings=settings,
    )

    client_type = resolve_client_type(request)
    service = AuthService(db=db, settings=settings)
    issued = await service.register(
        payload=payload,
        client_type=client_type,
        user_agent=request.headers.get("User-Agent"),
        ip_address=client_ip,
    )

    refresh_token_for_body: str | None = None
    if client_type == "web":
        set_web_auth_cookies(
            response=response,
            refresh_token=issued.refresh_token,
            settings=settings,
        )
    else:
        refresh_token_for_body = issued.refresh_token

    return AuthTokenResponse(
        access_token=issued.access_token,
        expires_in=issued.expires_in,
        refresh_token=refresh_token_for_body,
        session_id=issued.session.id,
        user=UserProfileResponse.model_validate(issued.user),
        settings=UserSettingsResponse.model_validate(issued.settings),
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    summary="Authenticate with email and password",
)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> AuthTokenResponse:
    client_ip = get_client_ip(request)
    await enforce_rate_limit(
        scope="auth:login",
        identifier=f"{client_ip}:{payload.email}",
        max_requests=settings.auth_rate_limit_login_max,
        window_seconds=settings.auth_rate_limit_window_seconds,
        settings=settings,
    )

    client_type = resolve_client_type(request)
    service = AuthService(db=db, settings=settings)
    issued = await service.login(
        payload=payload,
        client_type=client_type,
        user_agent=request.headers.get("User-Agent"),
        ip_address=client_ip,
    )

    refresh_token_for_body: str | None = None
    if client_type == "web":
        set_web_auth_cookies(
            response=response,
            refresh_token=issued.refresh_token,
            settings=settings,
        )
    else:
        refresh_token_for_body = issued.refresh_token

    return AuthTokenResponse(
        access_token=issued.access_token,
        expires_in=issued.expires_in,
        refresh_token=refresh_token_for_body,
        session_id=issued.session.id,
        user=UserProfileResponse.model_validate(issued.user),
        settings=UserSettingsResponse.model_validate(issued.settings),
    )


@router.post(
    "/refresh",
    response_model=AuthTokenResponse,
    summary="Rotate refresh token and issue a fresh access token",
)
async def refresh_session(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> AuthTokenResponse:
    client_ip = get_client_ip(request)
    await enforce_rate_limit(
        scope="auth:refresh",
        identifier=client_ip,
        max_requests=settings.auth_rate_limit_refresh_max,
        window_seconds=settings.auth_rate_limit_window_seconds,
        settings=settings,
    )

    client_type = resolve_client_type(request)
    cookie_token = request.cookies.get(settings.auth_refresh_cookie_name)
    body_token = payload.refresh_token if payload else None

    if body_token:
        raw_refresh_token = body_token
        used_cookie = False
    elif cookie_token:
        verify_csrf_for_cookie_request(request=request, settings=settings)
        raw_refresh_token = cookie_token
        used_cookie = True
    else:
        raise UnauthorizedError("Missing refresh token.", code="INVALID_REFRESH_TOKEN")

    service = AuthService(db=db, settings=settings)
    try:
        issued = await service.refresh(
            raw_refresh_token=raw_refresh_token,
            client_type=client_type,
            user_agent=request.headers.get("User-Agent"),
            ip_address=client_ip,
        )
    except UnauthorizedError:
        if used_cookie or client_type == "web":
            clear_web_auth_cookies(response=response, settings=settings)
        raise

    refresh_token_for_body: str | None = None
    if used_cookie or client_type == "web":
        set_web_auth_cookies(
            response=response,
            refresh_token=issued.refresh_token,
            settings=settings,
        )
    else:
        refresh_token_for_body = issued.refresh_token

    return AuthTokenResponse(
        access_token=issued.access_token,
        expires_in=issued.expires_in,
        refresh_token=refresh_token_for_body,
        session_id=issued.session.id,
        user=UserProfileResponse.model_validate(issued.user),
        settings=UserSettingsResponse.model_validate(issued.settings),
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Revoke the current authentication session",
)
async def logout(
    request: Request,
    response: Response,
    payload: LogoutRequest | None = None,
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> MessageResponse:
    cookie_token = request.cookies.get(settings.auth_refresh_cookie_name)
    body_token = payload.refresh_token if payload else None
    auth_header = request.headers.get("Authorization", "")

    if cookie_token and not body_token and not auth_header.lower().startswith("bearer "):
        verify_csrf_for_cookie_request(request=request, settings=settings)

    service = AuthService(db=db, settings=settings)
    raw_token = body_token or cookie_token

    # If a valid bearer token is also present, ensure its session is revoked immediately
    session_to_revoke = None
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            try:
                from fastapi.security import HTTPAuthorizationCredentials

                auth_ctx = await get_auth_context(
                    credentials=HTTPAuthorizationCredentials(scheme="Bearer", credentials=token),
                    db=db,
                    settings=settings,
                )
                session_to_revoke = auth_ctx.session
            except UnauthorizedError:
                session_to_revoke = None

    await service.logout(session=session_to_revoke, raw_refresh_token=raw_token)
    clear_web_auth_cookies(response=response, settings=settings)
    return MessageResponse(message="Signed out successfully.")


@router.post(
    "/logout-all",
    response_model=MessageResponse,
    summary="Revoke all active sessions for the current user",
)
async def logout_all(
    request: Request,
    response: Response,
    auth_ctx: AuthenticatedContext = Depends(get_auth_context),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> MessageResponse:
    if request.cookies.get(settings.auth_refresh_cookie_name):
        verify_csrf_for_cookie_request(request=request, settings=settings)

    service = AuthService(db=db, settings=settings)
    await service.logout_all(user_id=auth_ctx.user.id)
    clear_web_auth_cookies(response=response, settings=settings)
    return MessageResponse(message="All active sessions have been revoked.")


@router.get(
    "/me",
    response_model=CurrentAuthResponse,
    summary="Return current authenticated user, settings, and active session",
)
async def get_me(
    auth_ctx: AuthenticatedContext = Depends(get_auth_context),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CurrentAuthResponse:
    user_service = UserService(db=db)
    user_settings = await user_service.ensure_user_settings(auth_ctx.user.id)
    session_info = SessionInfoResponse.model_validate(auth_ctx.session).model_copy(
        update={"is_current": True}
    )
    return CurrentAuthResponse(
        user=UserProfileResponse.model_validate(auth_ctx.user),
        settings=UserSettingsResponse.model_validate(user_settings),
        session=session_info,
    )


@router.get(
    "/sessions",
    response_model=SessionListResponse,
    summary="List active sessions owned by the authenticated user",
)
async def list_sessions(
    auth_ctx: AuthenticatedContext = Depends(get_auth_context),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> SessionListResponse:
    service = AuthService(db=db, settings=settings)
    active = await service.list_active_sessions(user_id=auth_ctx.user.id)
    items = [
        SessionInfoResponse.model_validate(sess).model_copy(
            update={"is_current": sess.id == auth_ctx.session.id}
        )
        for sess in active
    ]
    return SessionListResponse(sessions=items)


@router.delete(
    "/sessions/{session_id}",
    response_model=MessageResponse,
    summary="Revoke a specific session owned by the authenticated user",
)
async def revoke_session(
    session_id: uuid.UUID,
    auth_ctx: AuthenticatedContext = Depends(get_auth_context),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> MessageResponse:
    service = AuthService(db=db, settings=settings)
    await service.revoke_user_session(user_id=auth_ctx.user.id, session_id=session_id)
    return MessageResponse(message="Session revoked.")
