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


async def test_calendar_events_range_queries_and_unified_feed(client: AsyncClient) -> None:
    headers = await _auth_headers(client, "cal")
    base = datetime.now(UTC).replace(hour=10, minute=0, second=0, microsecond=0)

    # Reject invalid event where end_at < start_at
    bad = await client.post(
        "/api/v1/calendar/events",
        headers=headers,
        json={
            "title": "Broken Event",
            "start_at": base.isoformat(),
            "end_at": (base - timedelta(hours=1)).isoformat(),
        },
    )
    assert bad.status_code == 422

    # Create in-range event and out-of-range event
    ev1 = await client.post(
        "/api/v1/calendar/events",
        headers=headers,
        json={
            "title": "Design Review",
            "start_at": base.isoformat(),
            "end_at": (base + timedelta(hours=1)).isoformat(),
            "location": "Studio A",
            "color": "#632D40",
        },
    )
    assert ev1.status_code == 201
    ev1_id = ev1.json()["id"]

    ev2 = await client.post(
        "/api/v1/calendar/events",
        headers=headers,
        json={
            "title": "Next Month Retreat",
            "start_at": (base + timedelta(days=35)).isoformat(),
            "end_at": (base + timedelta(days=35, hours=2)).isoformat(),
        },
    )
    assert ev2.status_code == 201

    # Create a task due inside the range
    t1 = await client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"title": "Prepare slides", "due_date": (base + timedelta(hours=3)).isoformat()},
    )
    assert t1.status_code == 201

    # Range query for week view
    range_start = (base - timedelta(days=1)).isoformat()
    range_end = (base + timedelta(days=7)).isoformat()
    listed = await client.get(
        "/api/v1/calendar/events",
        headers=headers,
        params={"start_at": range_start, "end_at": range_end},
    )
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["id"] == ev1_id

    # Unified feed returns both events and scheduled tasks
    feed = await client.get(
        "/api/v1/calendar/feed",
        headers=headers,
        params={"start_at": range_start, "end_at": range_end},
    )
    assert feed.status_code == 200
    assert len(feed.json()["events"]) == 1
    assert len(feed.json()["tasks"]) == 1


async def test_reminders_and_dashboard_summary_calculations(client: AsyncClient) -> None:
    headers = await _auth_headers(client, "dash")
    now = datetime.now(UTC)
    today_noon = now.replace(hour=12, minute=0, second=0, microsecond=0)

    proj_id = (
        await client.post("/api/v1/projects", headers=headers, json={"name": "Q4 Goals"})
    ).json()["id"]

    # 1) Overdue task (2 days ago, todo)
    overdue = await client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "title": "Overdue Report",
            "project_id": proj_id,
            "due_date": (today_noon - timedelta(days=2)).isoformat(),
        },
    )
    assert overdue.status_code == 201

    # 2) Due today task (todo)
    today_task = await client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "title": "Submit Timesheet",
            "project_id": proj_id,
            "due_date": today_noon.isoformat(),
        },
    )
    assert today_task.status_code == 201
    today_task_id = today_task.json()["id"]

    # 3) Upcoming task (in 3 days, todo)
    upcoming = await client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "title": "Plan Sprint",
            "project_id": proj_id,
            "due_date": (today_noon + timedelta(days=3)).isoformat(),
        },
    )
    assert upcoming.status_code == 201

    # 4) Completed task
    done_task = await client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"title": "Finished Item", "project_id": proj_id, "status": "completed"},
    )
    assert done_task.status_code == 201

    # Reminders linked to today_task
    rem1 = await client.post(
        "/api/v1/reminders",
        headers=headers,
        json={
            "title": "Ping before noon",
            "remind_at": (now + timedelta(hours=2)).isoformat(),
            "task_id": today_task_id,
        },
    )
    assert rem1.status_code == 201
    rem1_id = rem1.json()["id"]

    rem2 = await client.post(
        "/api/v1/reminders",
        headers=headers,
        json={
            "title": "Dismiss me",
            "remind_at": (now + timedelta(hours=3)).isoformat(),
        },
    )
    assert rem2.status_code == 201
    rem2_id = rem2.json()["id"]

    dismissed = await client.post(f"/api/v1/reminders/{rem2_id}/dismiss", headers=headers)
    assert dismissed.status_code == 200
    assert dismissed.json()["status"] == "dismissed"

    # Dashboard summary
    summary = await client.get("/api/v1/dashboard/summary", headers=headers)
    assert summary.status_code == 200
    data = summary.json()
    assert data["stats"]["total_tasks"] == 4
    assert data["stats"]["completed_tasks"] == 1
    assert data["stats"]["overdue_tasks"] == 1
    assert data["stats"]["due_today_tasks"] == 1
    assert data["stats"]["completion_rate"] == 25.0
    assert len(data["overdue_tasks"]) == 1
    assert len(data["today_tasks"]) == 1
    assert len(data["upcoming_tasks"]) == 1
    assert len(data["upcoming_reminders"]) == 1
    assert data["upcoming_reminders"][0]["id"] == rem1_id
    assert len(data["project_progress"]) == 1
    assert data["project_progress"][0]["progress_percent"] == 25.0

    # Complete reminder 1
    completed_rem = await client.post(f"/api/v1/reminders/{rem1_id}/complete", headers=headers)
    assert completed_rem.status_code == 200
    assert completed_rem.json()["status"] == "completed"
