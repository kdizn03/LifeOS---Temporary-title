from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

_HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")

ProjectStatus = Literal["active", "on_hold", "completed", "archived"]
TaskStatus = Literal["todo", "in_progress", "completed", "cancelled"]
TaskPriority = Literal["low", "medium", "high", "urgent"]
ReminderStatus = Literal["pending", "completed", "dismissed"]


def _normalize_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _validate_hex_color(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not _HEX_COLOR_RE.match(cleaned):
        raise ValueError("Color must be a 6-digit hex code such as #632D40.")
    return cleaned.upper()


def _strip_required(value: str, label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} cannot be blank.")
    return cleaned


# ---------------------------------------------------------------------------
# Categories
# ---------------------------------------------------------------------------


class CategoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=80)
    color: str = Field(default="#632D40", max_length=16)
    icon: str | None = Field(default=None, max_length=40)

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _strip_required(v, "Category name")

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str) -> str:
        return _validate_hex_color(v) or "#632D40"


class CategoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=80)
    color: str | None = Field(default=None, max_length=16)
    icon: str | None = Field(default=None, max_length=40)

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        return _strip_required(v, "Category name") if v is not None else None

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str | None) -> str | None:
        return _validate_hex_color(v)


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    color: str
    icon: str | None
    created_at: datetime
    updated_at: datetime


class CategoryListResponse(BaseModel):
    items: list[CategoryResponse]
    total: int


# ---------------------------------------------------------------------------
# Tags
# ---------------------------------------------------------------------------


class TagCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=60)
    color: str = Field(default="#D5B995", max_length=16)

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _strip_required(v, "Tag name")

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str) -> str:
        return _validate_hex_color(v) or "#D5B995"


class TagUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=60)
    color: str | None = Field(default=None, max_length=16)

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        return _strip_required(v, "Tag name") if v is not None else None

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str | None) -> str | None:
        return _validate_hex_color(v)


class TagResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    color: str
    created_at: datetime
    updated_at: datetime


class TagListResponse(BaseModel):
    items: list[TagResponse]
    total: int


# ---------------------------------------------------------------------------
# Projects
# ---------------------------------------------------------------------------


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=4000)
    color: str = Field(default="#632D40", max_length=16)
    status: ProjectStatus = Field(default="active")
    start_date: datetime | None = None
    due_date: datetime | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        return _strip_required(v, "Project name")

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str) -> str:
        return _validate_hex_color(v) or "#632D40"

    @field_validator("start_date", "due_date")
    @classmethod
    def ensure_utc(cls, v: datetime | None) -> datetime | None:
        return _normalize_utc(v)

    @model_validator(mode="after")
    def validate_dates(self) -> ProjectCreate:
        if self.start_date and self.due_date and self.due_date < self.start_date:
            raise ValueError("Project due_date cannot be earlier than start_date.")
        return self


class ProjectUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=4000)
    color: str | None = Field(default=None, max_length=16)
    status: ProjectStatus | None = None
    start_date: datetime | None = None
    due_date: datetime | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str | None) -> str | None:
        return _strip_required(v, "Project name") if v is not None else None

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str | None) -> str | None:
        return _validate_hex_color(v)

    @field_validator("start_date", "due_date")
    @classmethod
    def ensure_utc(cls, v: datetime | None) -> datetime | None:
        return _normalize_utc(v)


class ProjectSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    color: str
    status: ProjectStatus


class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    description: str | None
    color: str
    status: ProjectStatus
    start_date: datetime | None
    due_date: datetime | None
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
    total_tasks: int = 0
    completed_tasks: int = 0
    progress_percent: float = 0.0


class ProjectListResponse(BaseModel):
    items: list[ProjectResponse]
    total: int
    page: int
    page_size: int


# ---------------------------------------------------------------------------
# Tasks & Subtasks
# ---------------------------------------------------------------------------


class TaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=10000)
    status: TaskStatus = Field(default="todo")
    priority: TaskPriority = Field(default="medium")
    project_id: uuid.UUID | None = None
    category_id: uuid.UUID | None = None
    parent_task_id: uuid.UUID | None = None
    due_date: datetime | None = None
    start_at: datetime | None = None
    position: int = Field(default=0, ge=0)
    tag_ids: list[uuid.UUID] = Field(default_factory=list)

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str) -> str:
        return _strip_required(v, "Task title")

    @field_validator("due_date", "start_at")
    @classmethod
    def ensure_utc(cls, v: datetime | None) -> datetime | None:
        return _normalize_utc(v)


class TaskUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=10000)
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    project_id: uuid.UUID | None = None
    category_id: uuid.UUID | None = None
    parent_task_id: uuid.UUID | None = None
    due_date: datetime | None = None
    start_at: datetime | None = None
    position: int | None = Field(default=None, ge=0)
    tag_ids: list[uuid.UUID] | None = None

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str | None) -> str | None:
        return _strip_required(v, "Task title") if v is not None else None

    @field_validator("due_date", "start_at")
    @classmethod
    def ensure_utc(cls, v: datetime | None) -> datetime | None:
        return _normalize_utc(v)


class TaskTagsSetRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tag_ids: list[uuid.UUID] = Field(default_factory=list)


class SubtaskSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    parent_task_id: uuid.UUID | None
    title: str
    status: TaskStatus
    priority: TaskPriority
    due_date: datetime | None
    completed_at: datetime | None
    position: int


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    project_id: uuid.UUID | None
    category_id: uuid.UUID | None
    parent_task_id: uuid.UUID | None
    title: str
    description: str | None
    status: TaskStatus
    priority: TaskPriority
    due_date: datetime | None
    start_at: datetime | None
    completed_at: datetime | None
    position: int
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
    project: ProjectSummaryResponse | None = None
    category: CategoryResponse | None = None
    tags: list[TagResponse] = Field(default_factory=list)
    subtask_count: int = 0
    completed_subtask_count: int = 0


class TaskDetailResponse(TaskResponse):
    subtasks: list[SubtaskSummaryResponse] = Field(default_factory=list)
    reminders: list[ReminderResponse] = Field(default_factory=list)


class TaskListResponse(BaseModel):
    items: list[TaskResponse]
    total: int
    page: int
    page_size: int


# ---------------------------------------------------------------------------
# Calendar Events & Feed
# ---------------------------------------------------------------------------


class CalendarEventCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    start_at: datetime
    end_at: datetime
    all_day: bool = False
    location: str | None = Field(default=None, max_length=240)
    color: str = Field(default="#632D40", max_length=16)
    project_id: uuid.UUID | None = None
    task_id: uuid.UUID | None = None

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str) -> str:
        return _strip_required(v, "Event title")

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str) -> str:
        return _validate_hex_color(v) or "#632D40"

    @field_validator("start_at", "end_at")
    @classmethod
    def ensure_utc(cls, v: datetime) -> datetime:
        normalized = _normalize_utc(v)
        assert normalized is not None
        return normalized

    @model_validator(mode="after")
    def validate_range(self) -> CalendarEventCreate:
        if self.end_at < self.start_at:
            raise ValueError("Event end_at must be greater than or equal to start_at.")
        return self


class CalendarEventUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    start_at: datetime | None = None
    end_at: datetime | None = None
    all_day: bool | None = None
    location: str | None = Field(default=None, max_length=240)
    color: str | None = Field(default=None, max_length=16)
    project_id: uuid.UUID | None = None
    task_id: uuid.UUID | None = None

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str | None) -> str | None:
        return _strip_required(v, "Event title") if v is not None else None

    @field_validator("color")
    @classmethod
    def check_color(cls, v: str | None) -> str | None:
        return _validate_hex_color(v)

    @field_validator("start_at", "end_at")
    @classmethod
    def ensure_utc(cls, v: datetime | None) -> datetime | None:
        return _normalize_utc(v)


class CalendarEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    project_id: uuid.UUID | None
    task_id: uuid.UUID | None
    title: str
    description: str | None
    start_at: datetime
    end_at: datetime
    all_day: bool
    location: str | None
    color: str
    created_at: datetime
    updated_at: datetime


class CalendarEventListResponse(BaseModel):
    items: list[CalendarEventResponse]
    total: int


class CalendarFeedResponse(BaseModel):
    start_at: datetime
    end_at: datetime
    events: list[CalendarEventResponse]
    tasks: list[TaskResponse]


# ---------------------------------------------------------------------------
# Reminders
# ---------------------------------------------------------------------------


class ReminderCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=240)
    remind_at: datetime
    task_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str) -> str:
        return _strip_required(v, "Reminder title")

    @field_validator("remind_at")
    @classmethod
    def ensure_utc(cls, v: datetime) -> datetime:
        normalized = _normalize_utc(v)
        assert normalized is not None
        return normalized


class ReminderUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=240)
    remind_at: datetime | None = None
    status: ReminderStatus | None = None
    task_id: uuid.UUID | None = None
    event_id: uuid.UUID | None = None

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str | None) -> str | None:
        return _strip_required(v, "Reminder title") if v is not None else None

    @field_validator("remind_at")
    @classmethod
    def ensure_utc(cls, v: datetime | None) -> datetime | None:
        return _normalize_utc(v)


class ReminderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    task_id: uuid.UUID | None
    event_id: uuid.UUID | None
    title: str
    remind_at: datetime
    status: ReminderStatus
    delivered_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ReminderListResponse(BaseModel):
    items: list[ReminderResponse]
    total: int
    page: int
    page_size: int


# ---------------------------------------------------------------------------
# Productivity Dashboard
# ---------------------------------------------------------------------------


class ProductivityStatsResponse(BaseModel):
    total_tasks: int
    todo_tasks: int
    in_progress_tasks: int
    completed_tasks: int
    overdue_tasks: int
    due_today_tasks: int
    completion_rate: float


class DashboardProjectProgressResponse(BaseModel):
    id: uuid.UUID
    name: str
    color: str
    status: ProjectStatus
    due_date: datetime | None
    total_tasks: int
    completed_tasks: int
    progress_percent: float


class DashboardSummaryResponse(BaseModel):
    generated_at: datetime
    today_date: str
    stats: ProductivityStatsResponse
    today_tasks: list[TaskResponse]
    overdue_tasks: list[TaskResponse]
    upcoming_tasks: list[TaskResponse]
    today_events: list[CalendarEventResponse]
    upcoming_reminders: list[ReminderResponse]
    project_progress: list[DashboardProjectProgressResponse]


TaskDetailResponse.model_rebuild()
