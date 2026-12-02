from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.productivity.models import CalendarEvent, Reminder, Task
from app.modules.productivity.schemas import (
    CalendarEventResponse,
    DashboardProjectProgressResponse,
    DashboardSummaryResponse,
    ProductivityStatsResponse,
    ReminderResponse,
)
from app.modules.productivity.services.projects import ProjectService
from app.modules.productivity.services.tasks import serialize_task


class DashboardService:
    """Aggregates user-scoped productivity summaries without AI dependencies."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_summary(
        self,
        *,
        user_id: uuid.UUID,
        reference_now: datetime | None = None,
    ) -> DashboardSummaryResponse:
        now = reference_now.astimezone(UTC) if reference_now else datetime.now(UTC)
        start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        end_of_today = start_of_today + timedelta(days=1) - timedelta(microseconds=1)
        upcoming_end = start_of_today + timedelta(days=8) - timedelta(microseconds=1)

        tasks_res = await self._db.execute(
            select(Task)
            .where(Task.user_id == user_id, Task.archived_at.is_(None))
            .order_by(Task.due_date.asc().nulls_last(), Task.created_at.desc())
        )
        all_tasks = list(tasks_res.scalars().unique().all())

        total_tasks = len(all_tasks)
        todo_count = sum(1 for t in all_tasks if t.status == "todo")
        in_progress_count = sum(1 for t in all_tasks if t.status == "in_progress")
        completed_count = sum(1 for t in all_tasks if t.status == "completed")
        completion_rate = round((completed_count / total_tasks) * 100.0, 1) if total_tasks else 0.0

        active_statuses = {"todo", "in_progress"}

        overdue_tasks = [
            t
            for t in all_tasks
            if t.status in active_statuses
            and t.due_date is not None
            and t.due_date < start_of_today
        ]
        today_tasks = [
            t
            for t in all_tasks
            if t.due_date is not None and start_of_today <= t.due_date <= end_of_today
        ]
        upcoming_tasks = [
            t
            for t in all_tasks
            if t.status in active_statuses
            and t.due_date is not None
            and end_of_today < t.due_date <= upcoming_end
        ]

        events_res = await self._db.execute(
            select(CalendarEvent)
            .where(
                CalendarEvent.user_id == user_id,
                CalendarEvent.start_at <= end_of_today,
                CalendarEvent.end_at >= start_of_today,
            )
            .order_by(CalendarEvent.start_at.asc())
        )
        today_events = [
            CalendarEventResponse.model_validate(e) for e in events_res.scalars().all()
        ]

        reminders_res = await self._db.execute(
            select(Reminder)
            .where(
                Reminder.user_id == user_id,
                Reminder.status == "pending",
                Reminder.remind_at <= upcoming_end,
            )
            .order_by(Reminder.remind_at.asc())
            .limit(10)
        )
        upcoming_reminders = [
            ReminderResponse.model_validate(r) for r in reminders_res.scalars().all()
        ]

        project_service = ProjectService(db=self._db)
        active_projects, _ = await project_service.list_projects(
            user_id=user_id,
            include_archived=False,
            page=1,
            page_size=20,
        )
        project_progress = [
            DashboardProjectProgressResponse(
                id=p.id,
                name=p.name,
                color=p.color,
                status=p.status,
                due_date=p.due_date,
                total_tasks=p.total_tasks,
                completed_tasks=p.completed_tasks,
                progress_percent=p.progress_percent,
            )
            for p in active_projects
        ]

        return DashboardSummaryResponse(
            generated_at=now,
            today_date=start_of_today.date().isoformat(),
            stats=ProductivityStatsResponse(
                total_tasks=total_tasks,
                todo_tasks=todo_count,
                in_progress_tasks=in_progress_count,
                completed_tasks=completed_count,
                overdue_tasks=len(overdue_tasks),
                due_today_tasks=len(today_tasks),
                completion_rate=completion_rate,
            ),
            today_tasks=[serialize_task(t) for t in today_tasks[:20]],
            overdue_tasks=[serialize_task(t) for t in overdue_tasks[:20]],
            upcoming_tasks=[serialize_task(t) for t in upcoming_tasks[:20]],
            today_events=today_events,
            upcoming_reminders=upcoming_reminders,
            project_progress=project_progress,
        )
