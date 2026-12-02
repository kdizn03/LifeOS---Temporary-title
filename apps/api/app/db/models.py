"""Central SQLAlchemy model registry for Alembic metadata discovery."""

from app.modules.auth.models import Session
from app.modules.productivity.models import (
    CalendarEvent,
    Category,
    Project,
    Reminder,
    Tag,
    Task,
    task_tags_table,
)
from app.modules.users.models import User, UserSettings

__all__ = [
    "CalendarEvent",
    "Category",
    "Project",
    "Reminder",
    "Session",
    "Tag",
    "Task",
    "User",
    "UserSettings",
    "task_tags_table",
]
