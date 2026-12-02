from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.modules.productivity.models import CalendarEvent, Reminder, Task
from app.modules.productivity.schemas import ReminderCreate, ReminderStatus, ReminderUpdate


class ReminderService:
    """User-scoped reminder CRUD and status transition service."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def _validate_links(
        self,
        *,
        user_id: uuid.UUID,
        task_id: uuid.UUID | None,
        event_id: uuid.UUID | None,
    ) -> None:
        if task_id is not None:
            task = await self._db.execute(
                select(Task.id).where(Task.id == task_id, Task.user_id == user_id)
            )
            if task.scalar_one_or_none() is None:
                raise NotFoundError("Referenced task not found.", code="TASK_NOT_FOUND")
        if event_id is not None:
            event = await self._db.execute(
                select(CalendarEvent.id).where(
                    CalendarEvent.id == event_id,
                    CalendarEvent.user_id == user_id,
                )
            )
            if event.scalar_one_or_none() is None:
                raise NotFoundError("Referenced calendar event not found.", code="EVENT_NOT_FOUND")

    async def get_reminder(self, *, user_id: uuid.UUID, reminder_id: uuid.UUID) -> Reminder:
        result = await self._db.execute(
            select(Reminder).where(Reminder.id == reminder_id, Reminder.user_id == user_id)
        )
        reminder = result.scalar_one_or_none()
        if reminder is None:
            raise NotFoundError("Reminder not found.", code="REMINDER_NOT_FOUND")
        return reminder

    async def list_reminders(
        self,
        *,
        user_id: uuid.UUID,
        status: ReminderStatus | None = None,
        task_id: uuid.UUID | None = None,
        event_id: uuid.UUID | None = None,
        upcoming_only: bool = False,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Reminder], int]:
        stmt = select(Reminder).where(Reminder.user_id == user_id)
        count_stmt = select(func.count(Reminder.id)).where(Reminder.user_id == user_id)

        if status is not None:
            stmt = stmt.where(Reminder.status == status)
            count_stmt = count_stmt.where(Reminder.status == status)
        if task_id is not None:
            stmt = stmt.where(Reminder.task_id == task_id)
            count_stmt = count_stmt.where(Reminder.task_id == task_id)
        if event_id is not None:
            stmt = stmt.where(Reminder.event_id == event_id)
            count_stmt = count_stmt.where(Reminder.event_id == event_id)
        if upcoming_only:
            now = datetime.now(UTC)
            stmt = stmt.where(Reminder.status == "pending", Reminder.remind_at >= now)
            count_stmt = count_stmt.where(Reminder.status == "pending", Reminder.remind_at >= now)

        total = int((await self._db.execute(count_stmt)).scalar_one())
        stmt = (
            stmt.order_by(Reminder.remind_at.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list((await self._db.execute(stmt)).scalars().all())
        return items, total

    async def create_reminder(
        self, *, user_id: uuid.UUID, payload: ReminderCreate
    ) -> Reminder:
        await self._validate_links(
            user_id=user_id, task_id=payload.task_id, event_id=payload.event_id
        )
        reminder = Reminder(
            user_id=user_id,
            task_id=payload.task_id,
            event_id=payload.event_id,
            title=payload.title,
            remind_at=payload.remind_at,
            status="pending",
        )
        self._db.add(reminder)
        await self._db.commit()
        await self._db.refresh(reminder)
        return reminder

    async def update_reminder(
        self,
        *,
        user_id: uuid.UUID,
        reminder_id: uuid.UUID,
        payload: ReminderUpdate,
    ) -> Reminder:
        reminder = await self.get_reminder(user_id=user_id, reminder_id=reminder_id)
        fields = payload.model_fields_set

        if "task_id" in fields:
            await self._validate_links(user_id=user_id, task_id=payload.task_id, event_id=None)
            reminder.task_id = payload.task_id
        if "event_id" in fields:
            await self._validate_links(user_id=user_id, task_id=None, event_id=payload.event_id)
            reminder.event_id = payload.event_id
        if "title" in fields and payload.title is not None:
            reminder.title = payload.title
        if "remind_at" in fields and payload.remind_at is not None:
            reminder.remind_at = payload.remind_at
        if "status" in fields and payload.status is not None:
            reminder.status = payload.status
            if payload.status in ("completed", "dismissed") and reminder.delivered_at is None:
                reminder.delivered_at = datetime.now(UTC)

        reminder.updated_at = datetime.now(UTC)
        self._db.add(reminder)
        await self._db.commit()
        await self._db.refresh(reminder)
        return reminder

    async def mark_completed(self, *, user_id: uuid.UUID, reminder_id: uuid.UUID) -> Reminder:
        reminder = await self.get_reminder(user_id=user_id, reminder_id=reminder_id)
        now = datetime.now(UTC)
        reminder.status = "completed"
        reminder.delivered_at = reminder.delivered_at or now
        reminder.updated_at = now
        self._db.add(reminder)
        await self._db.commit()
        await self._db.refresh(reminder)
        return reminder

    async def mark_dismissed(self, *, user_id: uuid.UUID, reminder_id: uuid.UUID) -> Reminder:
        reminder = await self.get_reminder(user_id=user_id, reminder_id=reminder_id)
        now = datetime.now(UTC)
        reminder.status = "dismissed"
        reminder.delivered_at = reminder.delivered_at or now
        reminder.updated_at = now
        self._db.add(reminder)
        await self._db.commit()
        await self._db.refresh(reminder)
        return reminder

    async def delete_reminder(self, *, user_id: uuid.UUID, reminder_id: uuid.UUID) -> None:
        reminder = await self.get_reminder(user_id=user_id, reminder_id=reminder_id)
        await self._db.delete(reminder)
        await self._db.commit()
