from __future__ import annotations

import uuid
from datetime import timedelta

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import create_access_token, hash_refresh_token
from app.modules.auth.models import Session

STRONG_PASSWORD = "LifeOS!SecurePass99"


def _unique_email(prefix: str) -> str:
    return f"{prefix}.{uuid.uuid4().hex[:8]}@lifeos-test.example.com"


async def test_register_success_web_cookies_and_no_sensitive_leaks(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    email = _unique_email("regweb")
    response = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "web"},
        json={
            "email": email.upper(),
            "password": STRONG_PASSWORD,
            "full_name": "Alex Rivera",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["refresh_token"] is None  # Web refresh tokens stay in HttpOnly cookies only
    assert data["user"]["email"] == email.lower()
    assert data["user"]["full_name"] == "Alex Rivera"
    assert "password_hash" not in data["user"]
    assert data["settings"]["theme_mode"] == "light"

    # Verify HttpOnly refresh cookie and CSRF cookie were set
    set_cookie_headers = response.headers.get_list("set-cookie")
    assert any("lifeos_refresh_token=" in hdr and "HttpOnly" in hdr for hdr in set_cookie_headers)
    assert any("lifeos_csrf_token=" in hdr for hdr in set_cookie_headers)

    # Confirm DB stores hashed refresh token only (never raw cookie value)
    raw_cookie = response.cookies.get("lifeos_refresh_token")
    assert raw_cookie is not None
    stored_session = (
        await db_session.execute(
            select(Session).where(Session.id == uuid.UUID(data["session_id"]))
        )
    ).scalar_one()
    assert stored_session.refresh_token_hash == hash_refresh_token(raw_cookie)
    assert stored_session.refresh_token_hash != raw_cookie


async def test_register_validation_failures(client: AsyncClient) -> None:
    weak_pw = await client.post(
        "/api/v1/auth/register",
        json={"email": _unique_email("weak"), "password": "short", "full_name": "Test User"},
    )
    assert weak_pw.status_code == 422
    assert weak_pw.json()["error"]["code"] == "VALIDATION_ERROR"

    invalid_email = await client.post(
        "/api/v1/auth/register",
        json={"email": "not-an-email", "password": STRONG_PASSWORD, "full_name": "Test User"},
    )
    assert invalid_email.status_code == 422


async def test_duplicate_email_registration_rejected(client: AsyncClient) -> None:
    email = _unique_email("dup")
    first = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": "First User"},
    )
    assert first.status_code == 201

    second = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email.upper(), "password": STRONG_PASSWORD, "full_name": "Second User"},
    )
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"


async def test_login_success_and_invalid_credentials(client: AsyncClient) -> None:
    email = _unique_email("login")
    await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": "Morgan Lee"},
    )

    ok = await client.post(
        "/api/v1/auth/login",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["access_token"]
    assert body["refresh_token"]

    wrong_pw = await client.post(
        "/api/v1/auth/login",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": "WrongPassword!99"},
    )
    assert wrong_pw.status_code == 401
    assert wrong_pw.json()["error"]["code"] == "INVALID_CREDENTIALS"

    unknown_user = await client.post(
        "/api/v1/auth/login",
        headers={"X-Client-Type": "mobile"},
        json={"email": _unique_email("nobody"), "password": STRONG_PASSWORD},
    )
    assert unknown_user.status_code == 401
    assert unknown_user.json()["error"]["code"] == "INVALID_CREDENTIALS"
    assert wrong_pw.json()["error"]["message"] == unknown_user.json()["error"]["message"]


async def test_refresh_token_rotation_and_reuse_detection(client: AsyncClient) -> None:
    email = _unique_email("rotate")
    reg = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": "Rotation User"},
    )
    assert reg.status_code == 201
    token_1 = reg.json()["refresh_token"]
    access_1 = reg.json()["access_token"]

    # Rotate token_1 -> token_2
    refreshed = await client.post(
        "/api/v1/auth/refresh",
        headers={"X-Client-Type": "mobile"},
        json={"refresh_token": token_1},
    )
    assert refreshed.status_code == 200
    token_2 = refreshed.json()["refresh_token"]
    access_2 = refreshed.json()["access_token"]
    assert token_2 != token_1
    assert access_2 != access_1

    # Old session's access token is immediately invalid after rotation
    old_access_check = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_1}"},
    )
    assert old_access_check.status_code == 401

    # New access token works cleanly
    new_access_check = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_2}"},
    )
    assert new_access_check.status_code == 200

    # Reuse attack: re-presenting rotated token_1 must fail AND revoke token_2's family!
    reuse_attempt = await client.post(
        "/api/v1/auth/refresh",
        headers={"X-Client-Type": "mobile"},
        json={"refresh_token": token_1},
    )
    assert reuse_attempt.status_code == 401
    assert reuse_attempt.json()["error"]["code"] == "REFRESH_TOKEN_REUSE_DETECTED"

    # Successor access_2 and refresh token_2 must now both be revoked!
    compromised_access = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_2}"},
    )
    assert compromised_access.status_code == 401

    compromised_refresh = await client.post(
        "/api/v1/auth/refresh",
        headers={"X-Client-Type": "mobile"},
        json={"refresh_token": token_2},
    )
    assert compromised_refresh.status_code == 401


async def test_web_cookie_refresh_enforces_csrf_protection(client: AsyncClient) -> None:
    email = _unique_email("csrf")
    reg = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "web"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": "Web CSRF User"},
    )
    assert reg.status_code == 201
    csrf_token = reg.cookies.get("lifeos_csrf_token")
    assert csrf_token

    # Missing X-CSRF-Token must be rejected with 403
    missing_csrf = await client.post("/api/v1/auth/refresh", headers={"X-Client-Type": "web"})
    assert missing_csrf.status_code == 403
    assert missing_csrf.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"

    # Mismatched X-CSRF-Token must be rejected with 403
    bad_csrf = await client.post(
        "/api/v1/auth/refresh",
        headers={"X-Client-Type": "web", "X-CSRF-Token": "wrong-token"},
    )
    assert bad_csrf.status_code == 403

    # Matching X-CSRF-Token succeeds and rotates cookies
    good_csrf = await client.post(
        "/api/v1/auth/refresh",
        headers={"X-Client-Type": "web", "X-CSRF-Token": csrf_token},
    )
    assert good_csrf.status_code == 200
    assert good_csrf.json()["refresh_token"] is None


async def test_logout_revokes_session_immediately(client: AsyncClient) -> None:
    email = _unique_email("logout")
    reg = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": "Logout User"},
    )
    access_token = reg.json()["access_token"]
    refresh_token = reg.json()["refresh_token"]

    res = await client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {access_token}", "X-Client-Type": "mobile"},
        json={"refresh_token": refresh_token},
    )
    assert res.status_code == 200

    # Access token is immediately rejected after logout
    after_logout = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert after_logout.status_code == 401


async def test_expired_access_token_rejected_on_protected_route(
    client: AsyncClient,
    test_settings: Settings,
) -> None:
    email = _unique_email("expired")
    reg = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": "Expiry User"},
    )
    body = reg.json()
    expired_jwt, _ = create_access_token(
        user_id=uuid.UUID(body["user"]["id"]),
        session_id=uuid.UUID(body["session_id"]),
        settings=test_settings,
        expires_delta=timedelta(seconds=-10),
    )

    response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_jwt}"},
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "ACCESS_TOKEN_EXPIRED"


async def test_login_rate_limiting_returns_429(
    client: AsyncClient,
    test_settings: Settings,
) -> None:
    email = _unique_email("ratelimit")
    for _ in range(test_settings.auth_rate_limit_login_max):
        resp = await client.post(
            "/api/v1/auth/login",
            headers={"X-Client-Type": "mobile"},
            json={"email": email, "password": "WrongPassword!99"},
        )
        assert resp.status_code == 401

    throttled = await client.post(
        "/api/v1/auth/login",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": "WrongPassword!99"},
    )
    assert throttled.status_code == 429
    assert throttled.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    assert "Retry-After" in throttled.headers
