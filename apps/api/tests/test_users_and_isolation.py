from __future__ import annotations

import uuid

from httpx import AsyncClient

STRONG_PASSWORD = "LifeOS!SecurePass99"


def _unique_email(prefix: str) -> str:
    return f"{prefix}.{uuid.uuid4().hex[:8]}@lifeos-test.example.com"


async def _register_mobile_user(client: AsyncClient, prefix: str, full_name: str) -> dict[str, str]:
    email = _unique_email(prefix)
    resp = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": full_name},
    )
    assert resp.status_code == 201
    payload = resp.json()
    return {
        "email": email,
        "user_id": payload["user"]["id"],
        "session_id": payload["session_id"],
        "access_token": payload["access_token"],
        "refresh_token": payload["refresh_token"],
    }


async def test_unauthenticated_access_is_blocked(client: AsyncClient) -> None:
    for method, path in [
        ("GET", "/api/v1/auth/me"),
        ("GET", "/api/v1/auth/sessions"),
        ("GET", "/api/v1/users/me"),
        ("PATCH", "/api/v1/users/me"),
        ("GET", "/api/v1/users/me/settings"),
        ("PATCH", "/api/v1/users/me/settings"),
    ]:
        response = await client.request(method, path)
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "UNAUTHORIZED"


async def test_profile_and_settings_crud_persists_changes(client: AsyncClient) -> None:
    user_a = await _register_mobile_user(client, "profile", "Taylor Reed")
    headers = {"Authorization": f"Bearer {user_a['access_token']}"}

    profile_res = await client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"full_name": "Taylor M. Reed", "avatar_url": "https://example.com/avatar.png"},
    )
    assert profile_res.status_code == 200
    assert profile_res.json()["full_name"] == "Taylor M. Reed"
    assert profile_res.json()["avatar_url"] == "https://example.com/avatar.png"

    settings_res = await client.patch(
        "/api/v1/users/me/settings",
        headers=headers,
        json={
            "theme_mode": "dark",
            "timezone": "America/New_York",
            "locale": "en-GB",
            "week_starts_on": 0,
            "email_notifications_enabled": False,
            "push_notifications_enabled": True,
        },
    )
    assert settings_res.status_code == 200
    saved = settings_res.json()
    assert saved["theme_mode"] == "dark"
    assert saved["timezone"] == "America/New_York"
    assert saved["week_starts_on"] == 0
    assert saved["email_notifications_enabled"] is False

    # Re-fetch confirms persistence
    fetched = await client.get("/api/v1/users/me", headers=headers)
    assert fetched.status_code == 200
    assert fetched.json()["user"]["full_name"] == "Taylor M. Reed"
    assert fetched.json()["settings"]["theme_mode"] == "dark"


async def test_client_cannot_inject_user_id_or_privileged_fields(client: AsyncClient) -> None:
    user_a = await _register_mobile_user(client, "injecta", "User A")
    user_b = await _register_mobile_user(client, "injectb", "User B")

    # Attempting to pass another user's ID in PATCH payload is strictly forbidden
    profile_inject = await client.patch(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {user_a['access_token']}"},
        json={"user_id": user_b["user_id"], "full_name": "Hijacked"},
    )
    assert profile_inject.status_code == 422

    settings_inject = await client.patch(
        "/api/v1/users/me/settings",
        headers={"Authorization": f"Bearer {user_a['access_token']}"},
        json={"user_id": user_b["user_id"], "theme_mode": "dark"},
    )
    assert settings_inject.status_code == 422

    # Confirm User B was completely untouched
    user_b_state = await client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {user_b['access_token']}"},
    )
    assert user_b_state.status_code == 200
    assert user_b_state.json()["user"]["full_name"] == "User B"
    assert user_b_state.json()["settings"]["theme_mode"] == "light"


async def test_cross_user_session_isolation(client: AsyncClient) -> None:
    user_a = await _register_mobile_user(client, "isoa", "Alice Owner")
    user_b = await _register_mobile_user(client, "isob", "Bob Attacker")

    # User B lists sessions -> must ONLY see Bob's session, never Alice's
    bob_sessions = await client.get(
        "/api/v1/auth/sessions",
        headers={"Authorization": f"Bearer {user_b['access_token']}"},
    )
    assert bob_sessions.status_code == 200
    bob_ids = [s["id"] for s in bob_sessions.json()["sessions"]]
    assert user_b["session_id"] in bob_ids
    assert user_a["session_id"] not in bob_ids

    # User B attempts to revoke User A's session -> must receive 404 and leave Alice active
    attack = await client.delete(
        f"/api/v1/auth/sessions/{user_a['session_id']}",
        headers={"Authorization": f"Bearer {user_b['access_token']}"},
    )
    assert attack.status_code == 404

    # Alice's session must remain active and valid
    alice_me = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {user_a['access_token']}"},
    )
    assert alice_me.status_code == 200
    assert alice_me.json()["user"]["id"] == user_a["user_id"]
