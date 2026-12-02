from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppError, NotFoundError
from app.modules.productivity.models import Category, Project, Reminder, Tag, Task, task_tags_table
from app.modules.productivity.schemas import (
    CategoryResponse,
    ProjectSummaryResponse,
    ReminderResponse,
    SubtaskSummaryResponse,
    TagResponse,
    TaskCreate,
    TaskDetailResponse,
    TaskPriority,
    TaskResponse,
    TaskStatus,
    TaskUpdate,
)

TaskSortBy = Literal["created_at", "due_date", "priority", "position", "updated_at", "title"]
SortOrder = Literal["asc", "desc"]


def serialize_task(task: Task) -> TaskResponse:
    active_subtasks = [s for s in task.subtasks if s.archived_at is None]
    completed_subtasks = sum(1 for s in active_subtasks if s.status == "completed")
    return TaskResponse(
        id=task.id,
        user_id=task.user_id,
        project_id=task.project_id,
        category_id=task.category_id,
        parent_task_id=task.parent_task_id,
        title=task.title,
        description=task.description,
        status=task.status,  # type: ignore[arg-type]
        priority=task.priority,  # type: ignore[arg-type]
        due_date=task.due_date,
        start_at=task.start_at,
        completed_at=task.completed_at,
        position=task.position,
        archived_at=task.archived_at,
        created_at=task.created_at,
        updated_at=task.updated_at,
        project=(
            ProjectSummaryResponse.model_validate(task.project) if task.project else None
        ),
        category=(
            CategoryResponse.model_validate(task.category) if task.category else None
        ),
        tags=[TagResponse.model_validate(tag) for tag in task.tags],
        subtask_count=len(active_subtasks),
        completed_subtask_count=completed_subtasks,
    )


class TaskService:
    """User-scoped task, subtask, and tag association service with cycle prevention."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def _validate_project_owner(
        self, *, user_id: uuid.UUID, project_id: uuid.UUID | None
    ) -> None:
        if project_id is None:
            return
        result = await self._db.execute(
            select(Project.id).where(Project.id == project_id, Project.user_id == user_id)
        )
        if result.scalar_one_or_none() is None:
            raise NotFoundError("Referenced project not found.", code="PROJECT_NOT_FOUND")

    async def _validate_category_owner(
        self, *, user_id: uuid.UUID, category_id: uuid.UUID | None
    ) -> None:
        if category_id is None:
            return
        result = await self._db.execute(
            select(Category.id).where(Category.id == category_id, Category.user_id == user_id)
        )
        if result.scalar_one_or_none() is None:
            raise NotFoundError("Referenced category not found.", code="CATEGORY_NOT_FOUND")

    async def _validate_and_load_tags(
        self, *, user_id: uuid.UUID, tag_ids: list[uuid.UUID]
    ) -> list[Tag]:
        if not tag_ids:
            return []
        unique_ids = list(dict.fromkeys(tag_ids))
        result = await self._db.execute(
            select(Tag).where(Tag.user_id == user_id, Tag.id.in_(unique_ids))
        )
        tags = list(result.scalars().all())
        if len(tags) != len(unique_ids):
            raise NotFoundError("One or more referenced tags were not found.", code="TAG_NOT_FOUND")
        return tags

    async def _validate_parent_task(
        self,
        *,
        user_id: uuid.UUID,
        parent_task_id: uuid.UUID | None,
        current_task_id: uuid.UUID | None = None,
    ) -> None:
        if parent_task_id is None:
            return
        if current_task_id is not None and parent_task_id == current_task_id:
            raise AppError("A task cannot be its own parent.", code="TASK_CYCLE_DETECTED")

        # Walk ancestor chain to verify ownership AND prevent multi-hop cycles (A -> B -> C -> A)
        visited: set[uuid.UUID] = set()
        if current_task_id is not None:
            visited.add(current_task_id)

        cursor: uuid.UUID | None = parent_task_id
        depth = 0
        while cursor is not None:
            if cursor in visited:
                raise AppError(
                    "Task hierarchy cannot contain circular parent references.",
                    code="TASK_CYCLE_DETECTED",
                )
            visited.add(cursor)
            row = (
                await self._db.execute(
                    select(Task.id, Task.parent_task_id).where(
                        Task.id == cursor,
                        Task.user_id == user_id,
                    )
                )
            ).one_or_none()
            if row is None:
                if depth == 0:
                    raise NotFoundError("Referenced parent task not found.", code="TASK_NOT_FOUND")
                break
            cursor = row[1]
            depth += 1
            if depth > 25:
                raise AppError("Task nesting depth limit exceeded.", code="TASK_DEPTH_EXCEEDED")

    async def get_task_model(self, *, user_id: uuid.UUID, task_id: uuid.UUID) -> Task:
        result = await self._db.execute(
            select(Task)
            .options(
                selectinload(Task.project),
                selectinload(Task.category),
                selectinload(Task.tags),
                selectinload(Task.subtasks),
            )
            .where(Task.id == task_id, Task.user_id == user_id)
            .execution_options(populate_existing=True)
        )
        task = result.scalar_one_or_none()
        if task is None:
            raise NotFoundError("Task not found.", code="TASK_NOT_FOUND")
        return task

    async def get_task_detail(
        self, *, user_id: uuid.UUID, task_id: uuid.UUID
    ) -> TaskDetailResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        base = serialize_task(task)

        reminders_res = await self._db.execute(
            select(Reminder)
            .where(Reminder.user_id == user_id, Reminder.task_id == task.id)
            .order_by(Reminder.remind_at.asc())
        )
        reminders = [ReminderResponse.model_validate(r) for r in reminders_res.scalars().all()]

        ordered_subtasks = sorted(
            [s for s in task.subtasks if s.archived_at is None],
            key=lambda s: (s.position, s.created_at),
        )
        subtask_items = [SubtaskSummaryResponse.model_validate(s) for s in ordered_subtasks]

        return TaskDetailResponse(
            **base.model_dump(),
            subtasks=subtask_items,
            reminders=reminders,
        )

    async def list_tasks(
        self,
        *,
        user_id: uuid.UUID,
        status: TaskStatus | None = None,
        priority: TaskPriority | None = None,
        project_id: uuid.UUID | None = None,
        category_id: uuid.UUID | None = None,
        tag_id: uuid.UUID | None = None,
        parent_task_id: uuid.UUID | None = None,
        root_only: bool = False,
        include_archived: bool = False,
        due_before: datetime | None = None,
        due_after: datetime | None = None,
        search: str | None = None,
        sort_by: TaskSortBy = "created_at",
        sort_order: SortOrder = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[TaskResponse], int]:
        stmt = select(Task).where(Task.user_id == user_id)
        count_stmt = select(func.count(Task.id)).where(Task.user_id == user_id)

        if not include_archived:
            stmt = stmt.where(Task.archived_at.is_(None))
            count_stmt = count_stmt.where(Task.archived_at.is_(None))
        if status is not None:
            stmt = stmt.where(Task.status == status)
            count_stmt = count_stmt.where(Task.status == status)
        if priority is not None:
            stmt = stmt.where(Task.priority == priority)
            count_stmt = count_stmt.where(Task.priority == priority)
        if project_id is not None:
            stmt = stmt.where(Task.project_id == project_id)
            count_stmt = count_stmt.where(Task.project_id == project_id)
        if category_id is not None:
            stmt = stmt.where(Task.category_id == category_id)
            count_stmt = count_stmt.where(Task.category_id == category_id)
        if parent_task_id is not None:
            stmt = stmt.where(Task.parent_task_id == parent_task_id)
            count_stmt = count_stmt.where(Task.parent_task_id == parent_task_id)
        elif root_only:
            stmt = stmt.where(Task.parent_task_id.is_(None))
            count_stmt = count_stmt.where(Task.parent_task_id.is_(None))
        if tag_id is not None:
            stmt = stmt.join(task_tags_table, Task.id == task_tags_table.c.task_id).where(
                task_tags_table.c.tag_id == tag_id
            )
            count_stmt = count_stmt.join(
                task_tags_table, Task.id == task_tags_table.c.task_id
            ).where(task_tags_table.c.tag_id == tag_id)
        if due_before is not None:
            stmt = stmt.where(Task.due_date.is_not(None), Task.due_date <= due_before)
            count_stmt = count_stmt.where(Task.due_date.is_not(None), Task.due_date <= due_before)
        if due_after is not None:
            stmt = stmt.where(Task.due_date.is_not(None), Task.due_date >= due_after)
            count_stmt = count_stmt.where(Task.due_date.is_not(None), Task.due_date >= due_after)
        if search and search.strip():
            term = f"%{search.strip()}%"
            cond = Task.title.ilike(term) | Task.description.ilike(term)
            stmt = stmt.where(cond)
            count_stmt = count_stmt.where(cond)

        priority_rank = case(
            (Task.priority == "urgent", 4),
            (Task.priority == "high", 3),
            (Task.priority == "medium", 2),
            (Task.priority == "low", 1),
            else_=0,
        )
        sort_column = {
            "created_at": Task.created_at,
            "updated_at": Task.updated_at,
            "due_date": Task.due_date,
            "position": Task.position,
            "title": Task.title,
            "priority": priority_rank,
        }[sort_by]

        if sort_by == "due_date":
            order_expr = (
                sort_column.asc().nulls_last()
                if sort_order == "asc"
                else sort_column.desc().nulls_last()
            )
        else:
            order_expr = sort_column.asc() if sort_order == "asc" else sort_column.desc()

        total = int((await self._db.execute(count_stmt)).scalar_one())
        stmt = (
            stmt.order_by(order_expr, Task.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        tasks = list((await self._db.execute(stmt)).scalars().unique().all())
        return [serialize_task(t) for t in tasks], total

    async def create_task(self, *, user_id: uuid.UUID, payload: TaskCreate) -> TaskResponse:
        await self._validate_project_owner(user_id=user_id, project_id=payload.project_id)
        await self._validate_category_owner(user_id=user_id, category_id=payload.category_id)
        await self._validate_parent_task(user_id=user_id, parent_task_id=payload.parent_task_id)
        tags = await self._validate_and_load_tags(user_id=user_id, tag_ids=payload.tag_ids)

        now = datetime.now(UTC)
        task = Task(
            user_id=user_id,
            project_id=payload.project_id,
            category_id=payload.category_id,
            parent_task_id=payload.parent_task_id,
            title=payload.title,
            description=payload.description,
            status=payload.status,
            priority=payload.priority,
            due_date=payload.due_date,
            start_at=payload.start_at,
            completed_at=now if payload.status == "completed" else None,
            position=payload.position,
            tags=tags,
        )
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def update_task(
        self, *, user_id: uuid.UUID, task_id: uuid.UUID, payload: TaskUpdate
    ) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        fields = payload.model_fields_set

        if "project_id" in fields:
            await self._validate_project_owner(user_id=user_id, project_id=payload.project_id)
            task.project_id = payload.project_id
        if "category_id" in fields:
            await self._validate_category_owner(user_id=user_id, category_id=payload.category_id)
            task.category_id = payload.category_id
        if "parent_task_id" in fields:
            await self._validate_parent_task(
                user_id=user_id,
                parent_task_id=payload.parent_task_id,
                current_task_id=task.id,
            )
            task.parent_task_id = payload.parent_task_id
        if "tag_ids" in fields and payload.tag_ids is not None:
            task.tags = await self._validate_and_load_tags(
                user_id=user_id, tag_ids=payload.tag_ids
            )

        if "title" in fields and payload.title is not None:
            task.title = payload.title
        if "description" in fields:
            task.description = payload.description
        if "priority" in fields and payload.priority is not None:
            task.priority = payload.priority
        if "due_date" in fields:
            task.due_date = payload.due_date
        if "start_at" in fields:
            task.start_at = payload.start_at
        if "position" in fields and payload.position is not None:
            task.position = payload.position
        if "status" in fields and payload.status is not None:
            task.status = payload.status
            if payload.status == "completed":
                task.completed_at = task.completed_at or datetime.now(UTC)
            else:
                task.completed_at = None

        task.updated_at = datetime.now(UTC)
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def complete_task(self, *, user_id: uuid.UUID, task_id: uuid.UUID) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        now = datetime.now(UTC)
        task.status = "completed"
        task.completed_at = now
        task.updated_at = now
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def reopen_task(self, *, user_id: uuid.UUID, task_id: uuid.UUID) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        now = datetime.now(UTC)
        task.status = "todo"
        task.completed_at = None
        task.updated_at = now
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def archive_task(self, *, user_id: uuid.UUID, task_id: uuid.UUID) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        now = datetime.now(UTC)
        task.archived_at = now
        task.updated_at = now
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def delete_task(self, *, user_id: uuid.UUID, task_id: uuid.UUID) -> None:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        await self._db.delete(task)
        await self._db.commit()

    async def set_task_tags(
        self, *, user_id: uuid.UUID, task_id: uuid.UUID, tag_ids: list[uuid.UUID]
    ) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        task.tags = await self._validate_and_load_tags(user_id=user_id, tag_ids=tag_ids)
        task.updated_at = datetime.now(UTC)
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def add_tag_to_task(
        self, *, user_id: uuid.UUID, task_id: uuid.UUID, tag_id: uuid.UUID
    ) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        loaded = await self._validate_and_load_tags(user_id=user_id, tag_ids=[tag_id])
        tag = loaded[0]
        if all(existing.id != tag.id for existing in task.tags):
            task.tags.append(tag)
            task.updated_at = datetime.now(UTC)
            self._db.add(task)
            await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)

    async def remove_tag_from_task(
        self, *, user_id: uuid.UUID, task_id: uuid.UUID, tag_id: uuid.UUID
    ) -> TaskResponse:
        task = await self.get_task_model(user_id=user_id, task_id=task_id)
        task.tags = [existing for existing in task.tags if existing.id != tag_id]
        task.updated_at = datetime.now(UTC)
        self._db.add(task)
        await self._db.commit()
        refreshed = await self.get_task_model(user_id=user_id, task_id=task.id)
        return serialize_task(refreshed)
