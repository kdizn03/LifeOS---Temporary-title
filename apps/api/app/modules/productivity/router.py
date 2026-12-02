from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.schemas import MessageResponse
from app.modules.productivity.schemas import (
    CalendarEventCreate,
    CalendarEventListResponse,
    CalendarEventResponse,
    CalendarEventUpdate,
    CalendarFeedResponse,
    CategoryCreate,
    CategoryListResponse,
    CategoryResponse,
    CategoryUpdate,
    DashboardSummaryResponse,
    ProjectCreate,
    ProjectListResponse,
    ProjectResponse,
    ProjectStatus,
    ProjectUpdate,
    ReminderCreate,
    ReminderListResponse,
    ReminderResponse,
    ReminderStatus,
    ReminderUpdate,
    TagCreate,
    TagListResponse,
    TagResponse,
    TagUpdate,
    TaskCreate,
    TaskDetailResponse,
    TaskListResponse,
    TaskPriority,
    TaskResponse,
    TaskStatus,
    TaskTagsSetRequest,
    TaskUpdate,
)
from app.modules.productivity.services.calendar import CalendarService
from app.modules.productivity.services.categories_tags import CategoryService, TagService
from app.modules.productivity.services.dashboard import DashboardService
from app.modules.productivity.services.projects import ProjectService
from app.modules.productivity.services.reminders import ReminderService
from app.modules.productivity.services.tasks import SortOrder, TaskService, TaskSortBy
from app.modules.users.models import User

productivity_router = APIRouter()


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


# ---------------------------------------------------------------------------
# Categories
# ---------------------------------------------------------------------------

categories_router = APIRouter(prefix="/categories", tags=["Categories"])


@categories_router.get("", response_model=CategoryListResponse)
async def list_categories(
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CategoryListResponse:
    items = await CategoryService(db).list_categories(user_id=current_user.id)
    return CategoryListResponse(
        items=[CategoryResponse.model_validate(c) for c in items],
        total=len(items),
    )


@categories_router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CategoryResponse:
    created = await CategoryService(db).create_category(user_id=current_user.id, payload=payload)
    return CategoryResponse.model_validate(created)


@categories_router.patch("/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CategoryResponse:
    updated = await CategoryService(db).update_category(
        user_id=current_user.id, category_id=category_id, payload=payload
    )
    return CategoryResponse.model_validate(updated)


@categories_router.delete("/{category_id}", response_model=MessageResponse)
async def delete_category(
    category_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> MessageResponse:
    await CategoryService(db).delete_category(user_id=current_user.id, category_id=category_id)
    return MessageResponse(message="Category deleted.")


# ---------------------------------------------------------------------------
# Tags
# ---------------------------------------------------------------------------

tags_router = APIRouter(prefix="/tags", tags=["Tags"])


@tags_router.get("", response_model=TagListResponse)
async def list_tags(
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TagListResponse:
    items = await TagService(db).list_tags(user_id=current_user.id)
    return TagListResponse(
        items=[TagResponse.model_validate(t) for t in items],
        total=len(items),
    )


@tags_router.post("", response_model=TagResponse, status_code=status.HTTP_201_CREATED)
async def create_tag(
    payload: TagCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TagResponse:
    created = await TagService(db).create_tag(user_id=current_user.id, payload=payload)
    return TagResponse.model_validate(created)


@tags_router.patch("/{tag_id}", response_model=TagResponse)
async def update_tag(
    tag_id: uuid.UUID,
    payload: TagUpdate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TagResponse:
    updated = await TagService(db).update_tag(
        user_id=current_user.id, tag_id=tag_id, payload=payload
    )
    return TagResponse.model_validate(updated)


@tags_router.delete("/{tag_id}", response_model=MessageResponse)
async def delete_tag(
    tag_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> MessageResponse:
    await TagService(db).delete_tag(user_id=current_user.id, tag_id=tag_id)
    return MessageResponse(message="Tag deleted.")


# ---------------------------------------------------------------------------
# Projects
# ---------------------------------------------------------------------------

projects_router = APIRouter(prefix="/projects", tags=["Projects"])


@projects_router.get("", response_model=ProjectListResponse)
async def list_projects(
    status_filter: ProjectStatus | None = Query(default=None, alias="status"),
    include_archived: bool = Query(default=False),
    search: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ProjectListResponse:
    items, total = await ProjectService(db).list_projects(
        user_id=current_user.id,
        status=status_filter,
        include_archived=include_archived,
        search=search,
        page=page,
        page_size=page_size,
    )
    return ProjectListResponse(items=items, total=total, page=page, page_size=page_size)


@projects_router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ProjectResponse:
    return await ProjectService(db).create_project(user_id=current_user.id, payload=payload)


@projects_router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ProjectResponse:
    return await ProjectService(db).get_project(user_id=current_user.id, project_id=project_id)


@projects_router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: uuid.UUID,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ProjectResponse:
    return await ProjectService(db).update_project(
        user_id=current_user.id, project_id=project_id, payload=payload
    )


@projects_router.post("/{project_id}/archive", response_model=ProjectResponse)
async def archive_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ProjectResponse:
    return await ProjectService(db).archive_project(user_id=current_user.id, project_id=project_id)


@projects_router.post("/{project_id}/unarchive", response_model=ProjectResponse)
async def unarchive_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ProjectResponse:
    return await ProjectService(db).unarchive_project(
        user_id=current_user.id, project_id=project_id
    )


@projects_router.delete("/{project_id}", response_model=MessageResponse)
async def delete_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> MessageResponse:
    await ProjectService(db).delete_project(user_id=current_user.id, project_id=project_id)
    return MessageResponse(message="Project deleted.")


@projects_router.get("/{project_id}/tasks", response_model=TaskListResponse)
async def list_project_tasks(
    project_id: uuid.UUID,
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    include_archived: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskListResponse:
    # Verify project exists and belongs to current_user
    await ProjectService(db).get_project_model(user_id=current_user.id, project_id=project_id)
    items, total = await TaskService(db).list_tasks(
        user_id=current_user.id,
        project_id=project_id,
        status=status_filter,
        include_archived=include_archived,
        sort_by="position",
        sort_order="asc",
        page=page,
        page_size=page_size,
    )
    return TaskListResponse(items=items, total=total, page=page, page_size=page_size)


# ---------------------------------------------------------------------------
# Tasks, Subtasks & Task Tags
# ---------------------------------------------------------------------------

tasks_router = APIRouter(prefix="/tasks", tags=["Tasks"])


@tasks_router.get("", response_model=TaskListResponse)
async def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = Query(default=None),
    project_id: uuid.UUID | None = Query(default=None),
    category_id: uuid.UUID | None = Query(default=None),
    tag_id: uuid.UUID | None = Query(default=None),
    parent_task_id: uuid.UUID | None = Query(default=None),
    root_only: bool = Query(default=False),
    include_archived: bool = Query(default=False),
    due_before: datetime | None = Query(default=None),
    due_after: datetime | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    sort_by: TaskSortBy = Query(default="created_at"),
    sort_order: SortOrder = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskListResponse:
    items, total = await TaskService(db).list_tasks(
        user_id=current_user.id,
        status=status_filter,
        priority=priority,
        project_id=project_id,
        category_id=category_id,
        tag_id=tag_id,
        parent_task_id=parent_task_id,
        root_only=root_only,
        include_archived=include_archived,
        due_before=_ensure_utc(due_before),
        due_after=_ensure_utc(due_after),
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    return TaskListResponse(items=items, total=total, page=page, page_size=page_size)


@tasks_router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
async def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).create_task(user_id=current_user.id, payload=payload)


@tasks_router.get("/{task_id}", response_model=TaskDetailResponse)
async def get_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskDetailResponse:
    return await TaskService(db).get_task_detail(user_id=current_user.id, task_id=task_id)


@tasks_router.patch("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: uuid.UUID,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).update_task(
        user_id=current_user.id, task_id=task_id, payload=payload
    )


@tasks_router.post("/{task_id}/complete", response_model=TaskResponse)
async def complete_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).complete_task(user_id=current_user.id, task_id=task_id)


@tasks_router.post("/{task_id}/reopen", response_model=TaskResponse)
async def reopen_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).reopen_task(user_id=current_user.id, task_id=task_id)


@tasks_router.post("/{task_id}/archive", response_model=TaskResponse)
async def archive_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).archive_task(user_id=current_user.id, task_id=task_id)


@tasks_router.delete("/{task_id}", response_model=MessageResponse)
async def delete_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> MessageResponse:
    await TaskService(db).delete_task(user_id=current_user.id, task_id=task_id)
    return MessageResponse(message="Task deleted.")


@tasks_router.get("/{task_id}/subtasks", response_model=TaskListResponse)
async def list_subtasks(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskListResponse:
    service = TaskService(db)
    await service.get_task_model(user_id=current_user.id, task_id=task_id)
    items, total = await service.list_tasks(
        user_id=current_user.id,
        parent_task_id=task_id,
        sort_by="position",
        sort_order="asc",
        page=1,
        page_size=100,
    )
    return TaskListResponse(items=items, total=total, page=1, page_size=100)


@tasks_router.post(
    "/{task_id}/subtasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED
)
async def create_subtask(
    task_id: uuid.UUID,
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    service = TaskService(db)
    parent = await service.get_task_model(user_id=current_user.id, task_id=task_id)
    inherited_project = (
        payload.project_id if payload.project_id is not None else parent.project_id
    )
    subtask_payload = payload.model_copy(
        update={
            "parent_task_id": parent.id,
            "project_id": inherited_project,
        }
    )
    return await service.create_task(user_id=current_user.id, payload=subtask_payload)


@tasks_router.put("/{task_id}/tags", response_model=TaskResponse)
async def set_task_tags(
    task_id: uuid.UUID,
    payload: TaskTagsSetRequest,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).set_task_tags(
        user_id=current_user.id, task_id=task_id, tag_ids=payload.tag_ids
    )


@tasks_router.post("/{task_id}/tags/{tag_id}", response_model=TaskResponse)
async def attach_tag_to_task(
    task_id: uuid.UUID,
    tag_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).add_tag_to_task(
        user_id=current_user.id, task_id=task_id, tag_id=tag_id
    )


@tasks_router.delete("/{task_id}/tags/{tag_id}", response_model=TaskResponse)
async def detach_tag_from_task(
    task_id: uuid.UUID,
    tag_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> TaskResponse:
    return await TaskService(db).remove_tag_from_task(
        user_id=current_user.id, task_id=task_id, tag_id=tag_id
    )


# ---------------------------------------------------------------------------
# Calendar Events & Feed
# ---------------------------------------------------------------------------

calendar_router = APIRouter(prefix="/calendar", tags=["Calendar"])


@calendar_router.get("/events", response_model=CalendarEventListResponse)
async def list_calendar_events(
    start_at: datetime | None = Query(default=None),
    end_at: datetime | None = Query(default=None),
    project_id: uuid.UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CalendarEventListResponse:
    events = await CalendarService(db).list_events(
        user_id=current_user.id,
        start_at=_ensure_utc(start_at),
        end_at=_ensure_utc(end_at),
        project_id=project_id,
    )
    return CalendarEventListResponse(
        items=[CalendarEventResponse.model_validate(e) for e in events],
        total=len(events),
    )


@calendar_router.get("/feed", response_model=CalendarFeedResponse)
async def get_calendar_feed(
    start_at: datetime = Query(...),
    end_at: datetime = Query(...),
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CalendarFeedResponse:
    norm_start = _ensure_utc(start_at)
    norm_end = _ensure_utc(end_at)
    assert norm_start is not None and norm_end is not None
    return await CalendarService(db).get_calendar_feed(
        user_id=current_user.id,
        start_at=norm_start,
        end_at=norm_end,
    )


@calendar_router.post(
    "/events", response_model=CalendarEventResponse, status_code=status.HTTP_201_CREATED
)
async def create_calendar_event(
    payload: CalendarEventCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CalendarEventResponse:
    created = await CalendarService(db).create_event(user_id=current_user.id, payload=payload)
    return CalendarEventResponse.model_validate(created)


@calendar_router.get("/events/{event_id}", response_model=CalendarEventResponse)
async def get_calendar_event(
    event_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CalendarEventResponse:
    event = await CalendarService(db).get_event_model(user_id=current_user.id, event_id=event_id)
    return CalendarEventResponse.model_validate(event)


@calendar_router.patch("/events/{event_id}", response_model=CalendarEventResponse)
async def update_calendar_event(
    event_id: uuid.UUID,
    payload: CalendarEventUpdate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> CalendarEventResponse:
    updated = await CalendarService(db).update_event(
        user_id=current_user.id, event_id=event_id, payload=payload
    )
    return CalendarEventResponse.model_validate(updated)


@calendar_router.delete("/events/{event_id}", response_model=MessageResponse)
async def delete_calendar_event(
    event_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> MessageResponse:
    await CalendarService(db).delete_event(user_id=current_user.id, event_id=event_id)
    return MessageResponse(message="Calendar event deleted.")


# ---------------------------------------------------------------------------
# Reminders
# ---------------------------------------------------------------------------

reminders_router = APIRouter(prefix="/reminders", tags=["Reminders"])


@reminders_router.get("", response_model=ReminderListResponse)
async def list_reminders(
    status_filter: ReminderStatus | None = Query(default=None, alias="status"),
    task_id: uuid.UUID | None = Query(default=None),
    event_id: uuid.UUID | None = Query(default=None),
    upcoming_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ReminderListResponse:
    items, total = await ReminderService(db).list_reminders(
        user_id=current_user.id,
        status=status_filter,
        task_id=task_id,
        event_id=event_id,
        upcoming_only=upcoming_only,
        page=page,
        page_size=page_size,
    )
    return ReminderListResponse(
        items=[ReminderResponse.model_validate(r) for r in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@reminders_router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
async def create_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ReminderResponse:
    created = await ReminderService(db).create_reminder(user_id=current_user.id, payload=payload)
    return ReminderResponse.model_validate(created)


@reminders_router.get("/{reminder_id}", response_model=ReminderResponse)
async def get_reminder(
    reminder_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ReminderResponse:
    reminder = await ReminderService(db).get_reminder(
        user_id=current_user.id, reminder_id=reminder_id
    )
    return ReminderResponse.model_validate(reminder)


@reminders_router.patch("/{reminder_id}", response_model=ReminderResponse)
async def update_reminder(
    reminder_id: uuid.UUID,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ReminderResponse:
    updated = await ReminderService(db).update_reminder(
        user_id=current_user.id, reminder_id=reminder_id, payload=payload
    )
    return ReminderResponse.model_validate(updated)


@reminders_router.post("/{reminder_id}/complete", response_model=ReminderResponse)
async def complete_reminder(
    reminder_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ReminderResponse:
    updated = await ReminderService(db).mark_completed(
        user_id=current_user.id, reminder_id=reminder_id
    )
    return ReminderResponse.model_validate(updated)


@reminders_router.post("/{reminder_id}/dismiss", response_model=ReminderResponse)
async def dismiss_reminder(
    reminder_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> ReminderResponse:
    updated = await ReminderService(db).mark_dismissed(
        user_id=current_user.id, reminder_id=reminder_id
    )
    return ReminderResponse.model_validate(updated)


@reminders_router.delete("/{reminder_id}", response_model=MessageResponse)
async def delete_reminder(
    reminder_id: uuid.UUID,
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> MessageResponse:
    await ReminderService(db).delete_reminder(user_id=current_user.id, reminder_id=reminder_id)
    return MessageResponse(message="Reminder deleted.")


# ---------------------------------------------------------------------------
# Productivity Dashboard
# ---------------------------------------------------------------------------

dashboard_router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@dashboard_router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    current_user: User = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db),  # noqa: B008
) -> DashboardSummaryResponse:
    return await DashboardService(db).get_summary(user_id=current_user.id)


productivity_router.include_router(categories_router)
productivity_router.include_router(tags_router)
productivity_router.include_router(projects_router)
productivity_router.include_router(tasks_router)
productivity_router.include_router(calendar_router)
productivity_router.include_router(reminders_router)
productivity_router.include_router(dashboard_router)
