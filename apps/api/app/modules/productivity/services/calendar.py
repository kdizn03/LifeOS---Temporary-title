from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError, NotFoundError
from app.modules.productivity.models import CalendarEvent, Project, Task
from app.modules.productivity.schemas import (
    CalendarEventCreate,
    CalendarEventResponse,
    CalendarEventUpdate,
    CalendarFeedResponse,
)
from app.modules.productivity.services.tasks import serialize_task


class CalendarService:
    """User-scoped calendar events and unified date-range feed service."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def _validate_links(
        self,
        *,
        user_id: uuid.UUID,
        project_id: uuid.UUID | None,
        task_id: uuid.UUID | None,
    ) -> None:
        if project_id is not None:
            proj = await self._db.execute(
                select(Project.id).where(Project.id == project_id, Project.user_id == user_id)
            )
            if proj.scalar_one_or_none() is None:
                raise NotFoundError("Referenced project not found.", code="PROJECT_NOT_FOUND")
        if task_id is not None:
            task = await self._db.execute(
                select(Task.id).where(Task.id == task_id, Task.user_id == user_id)
            )
            if task.scalar_one_or_none() is None:
                raise NotFoundError("Referenced task not found.", code="TASK_NOT_FOUND")

    async def get_event_model(self, *, user_id: uuid.UUID, event_id: uuid.UUID) -> CalendarEvent:
        result = await self._db.execute(
            select(CalendarEvent).where(
                CalendarEvent.id == event_id,
                CalendarEvent.user_id == user_id,
            )
        )
        event = result.scalar_one_or_none()
        if event is None:
            raise NotFoundError("Calendar event not found.", code="EVENT_NOT_FOUND")
        return event

    async def list_events(
        self,
        *,
        user_id: uuid.UUID,
        start_at: datetime | None = None,
        end_at: datetime | None = None,
        project_id: uuid.UUID | None = None,
    ) -> list[CalendarEvent]:
        if start_at and end_at and end_at < start_at:
            raise AppError(
                "Query end_at must be greater than or equal to start_at.",
                code="INVALID_DATE_RANGE",
            )

        stmt = select(CalendarEvent).where(CalendarEvent.user_id == user_id)
        if start_at is not None and end_at is not None:
            # Standard interval overlap check: event overlaps [start_at, end_at]
            stmt = stmt.where(
                CalendarEvent.start_at <= end_at,
                CalendarEvent.end_at >= start_at,
            )
        elif start_at is not None:
            stmt = stmt.where(CalendarEvent.end_at >= start_at)
        elif end_at is not None:
            stmt = stmt.where(CalendarEvent.start_at <= end_at)

        if project_id is not None:
            stmt = stmt.where(CalendarEvent.project_id == project_id)

        stmt = stmt.order_by(CalendarEvent.start_at.asc())
        return list((await self._db.execute(stmt)).scalars().all())

    async def get_calendar_feed(
        self,
        *,
        user_id: uuid.UUID,
        start_at: datetime,
        end_at: datetime,
    ) -> CalendarFeedResponse:
        if end_at < start_at:
            raise AppError(
                "Query end_at must be greater than or equal to start_at.",
                code="INVALID_DATE_RANGE",
            )

        events = await self.list_events(user_id=user_id, start_at=start_at, end_at=end_at)
        task_stmt = (
            select(Task)
            .where(
                Task.user_id == user_id,
                Task.archived_at.is_(None),
                or_(
                    and_(
                        Task.due_date.is_not(None),
                        Task.due_date >= start_at,
                        Task.due_date <= end_at,
                    ),
                    and_(
                        Task.start_at.is_not(None),
                        Task.start_at >= start_at,
                        Task.start_at <= end_at,
                    ),
                ),
            )
            .order_by(Task.due_date.asc().nulls_last(), Task.start_at.asc().nulls_last())
        )
        tasks = list((await self._db.execute(task_stmt)).scalars().unique().all())

        return CalendarFeedResponse(
            start_at=start_at,
            end_at=end_at,
            events=[CalendarEventResponse.model_validate(e) for e in events],
            tasks=[serialize_task(t) for t in tasks],
        )

    async def create_event(
        self, *, user_id: uuid.UUID, payload: CalendarEventCreate
    ) -> CalendarEvent:
        await self._validate_links(
            user_id=user_id, project_id=payload.project_id, task_id=payload.task_id
        )
        event = CalendarEvent(
            user_id=user_id,
            project_id=payload.project_id,
            task_id=payload.task_id,
            title=payload.title,
            description=payload.description,
            start_at=payload.start_at,
            end_at=payload.end_at,
            all_day=payload.all_day,
            location=payload.location,
            color=payload.color,
        )
        self._db.add(event)
        await self._db.commit()
        await self._db.refresh(event)
        return event

    async def update_event(
        self,
        *,
        user_id: uuid.UUID,
        event_id: uuid.UUID,
        payload: CalendarEventUpdate,
    ) -> CalendarEvent:
        event = await self.get_event_model(user_id=user_id, event_id=event_id)
        fields = payload.model_fields_set

        next_start = (
            payload.start_at if ("start_at" in fields and payload.start_at) else event.start_at
        )
        next_end = payload.end_at if ("end_at" in fields and payload.end_at) else event.end_at
        if next_end < next_start:
            raise AppError(
                "Event end_at must be greater than or equal to start_at.",
                code="INVALID_DATE_RANGE",
            )

        if "project_id" in fields:
            await self._validate_links(
                user_id=user_id, project_id=payload.project_id, task_id=None
            )
            event.project_id = payload.project_id
        if "task_id" in fields:
            await self._validate_links(
                user_id=user_id, project_id=None, task_id=payload.task_id
            )
            event.task_id = payload.task_id

        if "title" in fields and payload.title is not None:
            event.title = payload.title
        if "description" in fields:
            event.description = payload.description
        if "start_at" in fields and payload.start_at is not None:
            event.start_at = payload.start_at
        if "end_at" in fields and payload.end_at is not None:
            event.end_at = payload.end_at
        if "all_day" in fields and payload.all_day is not None:
            event.all_day = payload.all_day
        if "location" in fields:
            event.location = payload.location
        if "color" in fields and payload.color is not None:
            event.color = payload.color

        event.updated_at = datetime.now(UTC)
        self._db.add(event)
        await self._db.commit()
        await self._db.refresh(event)
        return event

    async def delete_event(self, *, user_id: uuid.UUID, event_id: uuid.UUID) -> None:
        event = await self.get_event_model(user_id=user_id, event_id=event_id)
        await self._db.delete(event)
        await self._db.commit()
