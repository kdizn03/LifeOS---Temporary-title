from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError, NotFoundError
from app.modules.productivity.models import Project, Task
from app.modules.productivity.schemas import (
    ProjectCreate,
    ProjectResponse,
    ProjectStatus,
    ProjectUpdate,
)


def _compute_progress(total: int, completed: int) -> float:
    if total <= 0:
        return 0.0
    return round((completed / total) * 100.0, 1)


class ProjectService:
    """User-scoped project management and progress calculation service."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def _attach_task_counts(
        self, *, user_id: uuid.UUID, projects: list[Project]
    ) -> list[ProjectResponse]:
        if not projects:
            return []

        project_ids = [p.id for p in projects]
        counts_query = (
            select(
                Task.project_id,
                func.count(Task.id).label("total"),
                func.coalesce(
                    func.sum(case((Task.status == "completed", 1), else_=0)),
                    0,
                ).label("completed"),
            )
            .where(
                Task.user_id == user_id,
                Task.project_id.in_(project_ids),
                Task.archived_at.is_(None),
            )
            .group_by(Task.project_id)
        )
        rows = (await self._db.execute(counts_query)).all()
        counts_map: dict[uuid.UUID, tuple[int, int]] = {
            row[0]: (int(row[1]), int(row[2])) for row in rows if row[0] is not None
        }

        responses: list[ProjectResponse] = []
        for project in projects:
            total, completed = counts_map.get(project.id, (0, 0))
            responses.append(
                ProjectResponse.model_validate(project).model_copy(
                    update={
                        "total_tasks": total,
                        "completed_tasks": completed,
                        "progress_percent": _compute_progress(total, completed),
                    }
                )
            )
        return responses

    async def get_project_model(self, *, user_id: uuid.UUID, project_id: uuid.UUID) -> Project:
        result = await self._db.execute(
            select(Project).where(Project.id == project_id, Project.user_id == user_id)
        )
        project = result.scalar_one_or_none()
        if project is None:
            raise NotFoundError("Project not found.", code="PROJECT_NOT_FOUND")
        return project

    async def get_project(self, *, user_id: uuid.UUID, project_id: uuid.UUID) -> ProjectResponse:
        project = await self.get_project_model(user_id=user_id, project_id=project_id)
        enriched = await self._attach_task_counts(user_id=user_id, projects=[project])
        return enriched[0]

    async def list_projects(
        self,
        *,
        user_id: uuid.UUID,
        status: ProjectStatus | None = None,
        include_archived: bool = False,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[ProjectResponse], int]:
        stmt = select(Project).where(Project.user_id == user_id)
        count_stmt = select(func.count(Project.id)).where(Project.user_id == user_id)

        if not include_archived:
            stmt = stmt.where(Project.archived_at.is_(None))
            count_stmt = count_stmt.where(Project.archived_at.is_(None))

        if status is not None:
            stmt = stmt.where(Project.status == status)
            count_stmt = count_stmt.where(Project.status == status)

        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(Project.name.ilike(term) | Project.description.ilike(term))
            count_stmt = count_stmt.where(
                Project.name.ilike(term) | Project.description.ilike(term)
            )

        total = int((await self._db.execute(count_stmt)).scalar_one())
        stmt = (
            stmt.order_by(Project.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        projects = list((await self._db.execute(stmt)).scalars().all())
        enriched = await self._attach_task_counts(user_id=user_id, projects=projects)
        return enriched, total

    async def create_project(
        self, *, user_id: uuid.UUID, payload: ProjectCreate
    ) -> ProjectResponse:
        now = datetime.now(UTC)
        archived_at = now if payload.status == "archived" else None
        project = Project(
            user_id=user_id,
            name=payload.name,
            description=payload.description,
            color=payload.color,
            status=payload.status,
            start_date=payload.start_date,
            due_date=payload.due_date,
            archived_at=archived_at,
        )
        self._db.add(project)
        await self._db.commit()
        await self._db.refresh(project)
        enriched = await self._attach_task_counts(user_id=user_id, projects=[project])
        return enriched[0]

    async def update_project(
        self,
        *,
        user_id: uuid.UUID,
        project_id: uuid.UUID,
        payload: ProjectUpdate,
    ) -> ProjectResponse:
        project = await self.get_project_model(user_id=user_id, project_id=project_id)
        fields = payload.model_fields_set

        next_start = payload.start_date if "start_date" in fields else project.start_date
        next_due = payload.due_date if "due_date" in fields else project.due_date
        if next_start and next_due and next_due < next_start:
            raise AppError(
                "Project due_date cannot be earlier than start_date.",
                code="INVALID_DATE_RANGE",
            )

        if "name" in fields and payload.name is not None:
            project.name = payload.name
        if "description" in fields:
            project.description = payload.description
        if "color" in fields and payload.color is not None:
            project.color = payload.color
        if "start_date" in fields:
            project.start_date = payload.start_date
        if "due_date" in fields:
            project.due_date = payload.due_date
        if "status" in fields and payload.status is not None:
            project.status = payload.status
            if payload.status == "archived" and project.archived_at is None:
                project.archived_at = datetime.now(UTC)
            elif payload.status != "archived":
                project.archived_at = None

        project.updated_at = datetime.now(UTC)
        self._db.add(project)
        await self._db.commit()
        await self._db.refresh(project)
        enriched = await self._attach_task_counts(user_id=user_id, projects=[project])
        return enriched[0]

    async def archive_project(
        self, *, user_id: uuid.UUID, project_id: uuid.UUID
    ) -> ProjectResponse:
        project = await self.get_project_model(user_id=user_id, project_id=project_id)
        now = datetime.now(UTC)
        project.status = "archived"
        project.archived_at = now
        project.updated_at = now
        self._db.add(project)
        await self._db.commit()
        await self._db.refresh(project)
        enriched = await self._attach_task_counts(user_id=user_id, projects=[project])
        return enriched[0]

    async def unarchive_project(
        self, *, user_id: uuid.UUID, project_id: uuid.UUID
    ) -> ProjectResponse:
        project = await self.get_project_model(user_id=user_id, project_id=project_id)
        now = datetime.now(UTC)
        if project.status == "archived":
            project.status = "active"
        project.archived_at = None
        project.updated_at = now
        self._db.add(project)
        await self._db.commit()
        await self._db.refresh(project)
        enriched = await self._attach_task_counts(user_id=user_id, projects=[project])
        return enriched[0]

    async def delete_project(self, *, user_id: uuid.UUID, project_id: uuid.UUID) -> None:
        project = await self.get_project_model(user_id=user_id, project_id=project_id)
        await self._db.delete(project)
        await self._db.commit()
