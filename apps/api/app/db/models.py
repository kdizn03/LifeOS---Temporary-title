"""Central SQLAlchemy model registry for Alembic metadata discovery."""

from app.modules.auth.models import Session
from app.modules.users.models import User, UserSettings

__all__ = ["Session", "User", "UserSettings"]
