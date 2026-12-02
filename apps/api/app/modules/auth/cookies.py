from __future__ import annotations

from typing import Literal

from fastapi import Request, Response

from app.core.config import Settings
from app.core.exceptions import ForbiddenError
from app.core.security import constant_time_equals, generate_csrf_token


def resolve_client_type(request: Request) -> Literal["web", "mobile"]:
    raw = request.headers.get("X-Client-Type", "web").strip().lower()
    if raw == "mobile":
        return "mobile"
    return "web"


def set_web_auth_cookies(
    *,
    response: Response,
    refresh_token: str,
    settings: Settings,
) -> str:
    """Set HttpOnly refresh token cookie and readable double-submit CSRF cookie."""
    csrf_token = generate_csrf_token()
    max_age_seconds = settings.refresh_token_expire_days * 86400
    cookie_path = f"{settings.api_v1_prefix}/auth"

    response.set_cookie(
        key=settings.auth_refresh_cookie_name,
        value=refresh_token,
        max_age=max_age_seconds,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
        domain=settings.auth_cookie_domain,
        path=cookie_path,
    )
    response.set_cookie(
        key=settings.auth_csrf_cookie_name,
        value=csrf_token,
        max_age=max_age_seconds,
        httponly=False,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
        domain=settings.auth_cookie_domain,
        path="/",
    )
    return csrf_token


def clear_web_auth_cookies(*, response: Response, settings: Settings) -> None:
    """Clear HttpOnly refresh token and CSRF cookies."""
    cookie_path = f"{settings.api_v1_prefix}/auth"
    response.delete_cookie(
        key=settings.auth_refresh_cookie_name,
        domain=settings.auth_cookie_domain,
        path=cookie_path,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
    )
    response.delete_cookie(
        key=settings.auth_csrf_cookie_name,
        domain=settings.auth_cookie_domain,
        path="/",
        httponly=False,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
    )


def verify_csrf_for_cookie_request(*, request: Request, settings: Settings) -> None:
    """Enforce double-submit CSRF cookie + Origin verification for cookie-authenticated requests."""
    origin = request.headers.get("Origin")
    if origin and origin not in settings.cors_origin_list:
        raise ForbiddenError("Origin is not permitted.", code="CSRF_ORIGIN_MISMATCH")

    csrf_cookie = request.cookies.get(settings.auth_csrf_cookie_name)
    csrf_header = request.headers.get("X-CSRF-Token")
    if not csrf_cookie or not csrf_header:
        raise ForbiddenError("Missing CSRF validation token.", code="CSRF_VALIDATION_FAILED")

    if not constant_time_equals(csrf_cookie, csrf_header):
        raise ForbiddenError("Invalid CSRF validation token.", code="CSRF_VALIDATION_FAILED")
