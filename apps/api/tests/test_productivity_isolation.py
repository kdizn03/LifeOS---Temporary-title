from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient

STRONG_PASSWORD = "LifeOS!SecurePass99"


async def _register_user(client: AsyncClient, prefix: str) -> tuple[str, dict[str, str]]:
    email = f"{prefix}.{uuid.uuid4().hex[:8]}@lifeos-test.example.com"
    resp = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": f"User {prefix}"},
    )
    assert resp.status_code == 201
    body = resp.json()
    return body["user"]["id"], {"Authorization": f"Bearer {body['access_token']}"}


async def test_all_productivity_endpoints_require_authentication(client: AsyncClient) -> None:
    for method, path in [
        ("GET", "/api/v1/categories"),
        ("POST", "/api/v1/categories"),
        ("GET", "/api/v1/tags"),
        ("GET", "/api/v1/projects"),
        ("GET", "/api/v1/tasks"),
        ("GET", "/api/v1/calendar/events"),
        ("GET", "/api/v1/reminders"),
        ("GET", "/api/v1/dashboard/summary"),
    ]:
        res = await client.request(method, path)
        assert res.status_code == 401


async def test_cross_user_isolation_and_relationship_hijack_prevention(
    client: AsyncClient,
) -> None:
    alice_id, alice = await _register_user(client, "alice")
    _, bob = await _register_user(client, "bob")
    now = datetime.now(UTC)

    # Alice creates one of every productivity resource
    cat_resp = await client.post("/api/v1/categories", headers=alice, json={"name": "Private"})
    cat_id = cat_resp.json()["id"]
    tag_id = (await client.post("/api/v1/tags", headers=alice, json={"name": "Secret"})).json()[
        "id"
    ]
    proj_id = (
        await client.post("/api/v1/projects", headers=alice, json={"name": "Alice Project"})
    ).json()["id"]
    task_id = (
        await client.post(
            "/api/v1/tasks",
            headers=alice,
            json={"title": "Alice Task", "project_id": proj_id, "category_id": cat_id},
        )
    ).json()["id"]
    event_id = (
        await client.post(
            "/api/v1/calendar/events",
            headers=alice,
            json={
                "title": "Alice Event",
                "start_at": now.isoformat(),
                "end_at": (now + timedelta(hours=1)).isoformat(),
            },
        )
    ).json()["id"]
    rem_id = (
        await client.post(
            "/api/v1/reminders",
            headers=alice,
            json={"title": "Alice Reminder", "remind_at": (now + timedelta(hours=2)).isoformat()},
        )
    ).json()["id"]

    # 1) Bob cannot read, update, or delete any of Alice's resources (all return 404)
    for method, url in [
        ("PATCH", f"/api/v1/categories/{cat_id}"),
        ("DELETE", f"/api/v1/categories/{cat_id}"),
        ("PATCH", f"/api/v1/tags/{tag_id}"),
        ("DELETE", f"/api/v1/tags/{tag_id}"),
        ("GET", f"/api/v1/projects/{proj_id}"),
        ("GET", f"/api/v1/projects/{proj_id}/tasks"),
        ("PATCH", f"/api/v1/projects/{proj_id}"),
        ("DELETE", f"/api/v1/projects/{proj_id}"),
        ("GET", f"/api/v1/tasks/{task_id}"),
        ("PATCH", f"/api/v1/tasks/{task_id}"),
        ("POST", f"/api/v1/tasks/{task_id}/complete"),
        ("DELETE", f"/api/v1/tasks/{task_id}"),
        ("GET", f"/api/v1/calendar/events/{event_id}"),
        ("PATCH", f"/api/v1/calendar/events/{event_id}"),
        ("DELETE", f"/api/v1/calendar/events/{event_id}"),
        ("GET", f"/api/v1/reminders/{rem_id}"),
        ("POST", f"/api/v1/reminders/{rem_id}/complete"),
        ("DELETE", f"/api/v1/reminders/{rem_id}"),
    ]:
        if method == "PATCH":
            res = await client.patch(url, headers=bob, json={})
        else:
            res = await client.request(method, url, headers=bob)
        assert res.status_code == 404, f"Expected 404 for {method} {url}, got {res.status_code}"

    # 2) Bob cannot link his own tasks/events/reminders to Alice's resources
    assert (
        await client.post(
            "/api/v1/tasks", headers=bob, json={"title": "Hijack Proj", "project_id": proj_id}
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/tasks", headers=bob, json={"title": "Hijack Cat", "category_id": cat_id}
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/tasks", headers=bob, json={"title": "Hijack Parent", "parent_task_id": task_id}
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/tasks", headers=bob, json={"title": "Hijack Tag", "tag_ids": [tag_id]}
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/calendar/events",
            headers=bob,
            json={
                "title": "Hijack Event Link",
                "start_at": now.isoformat(),
                "end_at": (now + timedelta(hours=1)).isoformat(),
                "task_id": task_id,
            },
        )
    ).status_code == 404
    assert (
        await client.post(
            "/api/v1/reminders",
            headers=bob,
            json={
                "title": "Hijack Reminder Link",
                "remind_at": (now + timedelta(hours=1)).isoformat(),
                "event_id": event_id,
            },
        )
    ).status_code == 404

    # 3) Bob cannot inject Alice's user_id in request body (rejected with 422 extra="forbid")
    assert (
        await client.post(
            "/api/v1/tasks",
            headers=bob,
            json={"title": "Spoof Owner", "user_id": alice_id},
        )
    ).status_code == 422

    # 4) Bob's dashboard and lists remain completely empty
    assert (await client.get("/api/v1/dashboard/summary", headers=bob)).json()["stats"][
        "total_tasks"
    ] == 0
