from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient

STRONG_PASSWORD = "LifeOS!SecurePass99"


async def _auth_headers(client: AsyncClient, prefix: str) -> dict[str, str]:
    email = f"{prefix}.{uuid.uuid4().hex[:8]}@lifeos-test.example.com"
    resp = await client.post(
        "/api/v1/auth/register",
        headers={"X-Client-Type": "mobile"},
        json={"email": email, "password": STRONG_PASSWORD, "full_name": f"User {prefix}"},
    )
    assert resp.status_code == 201
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


async def test_categories_and_tags_crud_and_duplicate_prevention(client: AsyncClient) -> None:
    headers = await _auth_headers(client, "cattag")

    # Category CRUD + case-insensitive duplicate prevention
    c1 = await client.post(
        "/api/v1/categories",
        headers=headers,
        json={"name": "Work", "color": "#632D40", "icon": "briefcase"},
    )
    assert c1.status_code == 201
    cat_id = c1.json()["id"]

    dup_cat = await client.post(
        "/api/v1/categories",
        headers=headers,
        json={"name": "work", "color": "#492634"},
    )
    assert dup_cat.status_code == 409
    assert dup_cat.json()["error"]["code"] == "CATEGORY_ALREADY_EXISTS"

    c_upd = await client.patch(
        f"/api/v1/categories/{cat_id}",
        headers=headers,
        json={"name": "Deep Work", "color": "#492634"},
    )
    assert c_upd.status_code == 200
    assert c_upd.json()["name"] == "Deep Work"

    # Tag CRUD + duplicate prevention
    t1 = await client.post(
        "/api/v1/tags",
        headers=headers,
        json={"name": "Focus", "color": "#D5B995"},
    )
    assert t1.status_code == 201
    tag_id = t1.json()["id"]

    dup_tag = await client.post(
        "/api/v1/tags",
        headers=headers,
        json={"name": "FOCUS"},
    )
    assert dup_tag.status_code == 409
    assert dup_tag.json()["error"]["code"] == "TAG_ALREADY_EXISTS"

    t_upd = await client.patch(
        f"/api/v1/tags/{tag_id}",
        headers=headers,
        json={"name": "Priority", "color": "#9BAA98"},
    )
    assert t_upd.status_code == 200
    assert t_upd.json()["name"] == "Priority"

    assert (await client.delete(f"/api/v1/categories/{cat_id}", headers=headers)).status_code == 200
    assert (await client.delete(f"/api/v1/tags/{tag_id}", headers=headers)).status_code == 200


async def test_projects_tasks_subtasks_cycle_prevention_and_filtering(
    client: AsyncClient,
) -> None:
    headers = await _auth_headers(client, "projtask")
    now = datetime.now(UTC)

    # Create category, tags, and project
    cat_id = (
        await client.post("/api/v1/categories", headers=headers, json={"name": "Engineering"})
    ).json()["id"]
    tag_a = (await client.post("/api/v1/tags", headers=headers, json={"name": "Backend"})).json()[
        "id"
    ]
    tag_b = (await client.post("/api/v1/tags", headers=headers, json={"name": "Urgent"})).json()[
        "id"
    ]

    proj = await client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "name": "LifeOS Release",
            "description": "Ship Phase 2",
            "color": "#632D40",
            "start_date": now.isoformat(),
            "due_date": (now + timedelta(days=14)).isoformat(),
        },
    )
    assert proj.status_code == 201
    proj_id = proj.json()["id"]

    # Create parent task linked to project, category, and tag_a
    t1 = await client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "title": "Build Productivity API",
            "description": "Implement endpoints and tests",
            "priority": "high",
            "project_id": proj_id,
            "category_id": cat_id,
            "due_date": (now + timedelta(days=2)).isoformat(),
            "tag_ids": [tag_a],
        },
    )
    assert t1.status_code == 201
    t1_id = t1.json()["id"]
    assert len(t1.json()["tags"]) == 1

    # Create subtask under t1 (inherits project_id)
    sub1 = await client.post(
        f"/api/v1/tasks/{t1_id}/subtasks",
        headers=headers,
        json={"title": "Write cycle prevention", "priority": "urgent"},
    )
    assert sub1.status_code == 201
    sub1_id = sub1.json()["id"]
    assert sub1.json()["parent_task_id"] == t1_id
    assert sub1.json()["project_id"] == proj_id

    # Multi-hop cycle prevention: cannot set t1's parent to its child sub1 or to itself
    self_cycle = await client.patch(
        f"/api/v1/tasks/{t1_id}",
        headers=headers,
        json={"parent_task_id": t1_id},
    )
    assert self_cycle.status_code == 400
    assert self_cycle.json()["error"]["code"] == "TASK_CYCLE_DETECTED"

    child_cycle = await client.patch(
        f"/api/v1/tasks/{t1_id}",
        headers=headers,
        json={"parent_task_id": sub1_id},
    )
    assert child_cycle.status_code == 400
    assert child_cycle.json()["error"]["code"] == "TASK_CYCLE_DETECTED"

    # Attach tag_b, complete subtask, verify project progress = 50% (1 of 2 completed)
    tag_attach = await client.post(f"/api/v1/tasks/{t1_id}/tags/{tag_b}", headers=headers)
    assert tag_attach.status_code == 200
    assert len(tag_attach.json()["tags"]) == 2

    comp = await client.post(f"/api/v1/tasks/{sub1_id}/complete", headers=headers)
    assert comp.status_code == 200
    assert comp.json()["status"] == "completed"
    assert comp.json()["completed_at"] is not None

    proj_detail = await client.get(f"/api/v1/projects/{proj_id}", headers=headers)
    assert proj_detail.status_code == 200
    assert proj_detail.json()["total_tasks"] == 2
    assert proj_detail.json()["completed_tasks"] == 1
    assert proj_detail.json()["progress_percent"] == 50.0

    # Reopen subtask
    reopened = await client.post(f"/api/v1/tasks/{sub1_id}/reopen", headers=headers)
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "todo"
    assert reopened.json()["completed_at"] is None

    # Filter tasks by tag, priority, root_only, search, and pagination
    filtered = await client.get(
        "/api/v1/tasks",
        headers=headers,
        params={"tag_id": tag_b, "priority": "high", "root_only": "true", "search": "Productivity"},
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == t1_id

    # Project archive & unarchive
    archived = await client.post(f"/api/v1/projects/{proj_id}/archive", headers=headers)
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"
    assert archived.json()["archived_at"] is not None

    default_list = await client.get("/api/v1/projects", headers=headers)
    assert default_list.json()["total"] == 0

    with_archived = await client.get(
        "/api/v1/projects", headers=headers, params={"include_archived": "true"}
    )
    assert with_archived.json()["total"] == 1
