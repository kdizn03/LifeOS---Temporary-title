from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.modules.productivity.models import Category, Tag
from app.modules.productivity.schemas import (
    CategoryCreate,
    CategoryUpdate,
    TagCreate,
    TagUpdate,
)


class CategoryService:
    """User-scoped CRUD service for task categories."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_categories(self, *, user_id: uuid.UUID) -> list[Category]:
        result = await self._db.execute(
            select(Category)
            .where(Category.user_id == user_id)
            .order_by(func.lower(Category.name).asc())
        )
        return list(result.scalars().all())

    async def get_category(self, *, user_id: uuid.UUID, category_id: uuid.UUID) -> Category:
        result = await self._db.execute(
            select(Category).where(
                Category.id == category_id,
                Category.user_id == user_id,
            )
        )
        category = result.scalar_one_or_none()
        if category is None:
            raise NotFoundError("Category not found.", code="CATEGORY_NOT_FOUND")
        return category

    async def create_category(
        self, *, user_id: uuid.UUID, payload: CategoryCreate
    ) -> Category:
        existing = await self._db.execute(
            select(Category).where(
                Category.user_id == user_id,
                func.lower(Category.name) == payload.name.lower(),
            )
        )
        if existing.scalar_one_or_none() is not None:
            raise ConflictError(
                "A category with this name already exists.",
                code="CATEGORY_ALREADY_EXISTS",
            )

        category = Category(
            user_id=user_id,
            name=payload.name,
            color=payload.color,
            icon=payload.icon,
        )
        self._db.add(category)
        try:
            await self._db.commit()
        except IntegrityError as exc:
            await self._db.rollback()
            raise ConflictError(
                "A category with this name already exists.",
                code="CATEGORY_ALREADY_EXISTS",
            ) from exc
        await self._db.refresh(category)
        return category

    async def update_category(
        self,
        *,
        user_id: uuid.UUID,
        category_id: uuid.UUID,
        payload: CategoryUpdate,
    ) -> Category:
        category = await self.get_category(user_id=user_id, category_id=category_id)
        fields = payload.model_fields_set

        if "name" in fields and payload.name is not None:
            dup = await self._db.execute(
                select(Category).where(
                    Category.user_id == user_id,
                    Category.id != category_id,
                    func.lower(Category.name) == payload.name.lower(),
                )
            )
            if dup.scalar_one_or_none() is not None:
                raise ConflictError(
                    "A category with this name already exists.",
                    code="CATEGORY_ALREADY_EXISTS",
                )
            category.name = payload.name

        if "color" in fields and payload.color is not None:
            category.color = payload.color
        if "icon" in fields:
            category.icon = payload.icon

        category.updated_at = datetime.now(UTC)
        self._db.add(category)
        try:
            await self._db.commit()
        except IntegrityError as exc:
            await self._db.rollback()
            raise ConflictError(
                "A category with this name already exists.",
                code="CATEGORY_ALREADY_EXISTS",
            ) from exc
        await self._db.refresh(category)
        return category

    async def delete_category(self, *, user_id: uuid.UUID, category_id: uuid.UUID) -> None:
        category = await self.get_category(user_id=user_id, category_id=category_id)
        await self._db.delete(category)
        await self._db.commit()


class TagService:
    """User-scoped CRUD service for task tags."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_tags(self, *, user_id: uuid.UUID) -> list[Tag]:
        result = await self._db.execute(
            select(Tag).where(Tag.user_id == user_id).order_by(func.lower(Tag.name).asc())
        )
        return list(result.scalars().all())

    async def get_tag(self, *, user_id: uuid.UUID, tag_id: uuid.UUID) -> Tag:
        result = await self._db.execute(
            select(Tag).where(Tag.id == tag_id, Tag.user_id == user_id)
        )
        tag = result.scalar_one_or_none()
        if tag is None:
            raise NotFoundError("Tag not found.", code="TAG_NOT_FOUND")
        return tag

    async def create_tag(self, *, user_id: uuid.UUID, payload: TagCreate) -> Tag:
        existing = await self._db.execute(
            select(Tag).where(
                Tag.user_id == user_id,
                func.lower(Tag.name) == payload.name.lower(),
            )
        )
        if existing.scalar_one_or_none() is not None:
            raise ConflictError("A tag with this name already exists.", code="TAG_ALREADY_EXISTS")

        tag = Tag(user_id=user_id, name=payload.name, color=payload.color)
        self._db.add(tag)
        try:
            await self._db.commit()
        except IntegrityError as exc:
            await self._db.rollback()
            raise ConflictError(
                "A tag with this name already exists.",
                code="TAG_ALREADY_EXISTS",
            ) from exc
        await self._db.refresh(tag)
        return tag

    async def update_tag(
        self,
        *,
        user_id: uuid.UUID,
        tag_id: uuid.UUID,
        payload: TagUpdate,
    ) -> Tag:
        tag = await self.get_tag(user_id=user_id, tag_id=tag_id)
        fields = payload.model_fields_set

        if "name" in fields and payload.name is not None:
            dup = await self._db.execute(
                select(Tag).where(
                    Tag.user_id == user_id,
                    Tag.id != tag_id,
                    func.lower(Tag.name) == payload.name.lower(),
                )
            )
            if dup.scalar_one_or_none() is not None:
                raise ConflictError(
                    "A tag with this name already exists.",
                    code="TAG_ALREADY_EXISTS",
                )
            tag.name = payload.name

        if "color" in fields and payload.color is not None:
            tag.color = payload.color

        tag.updated_at = datetime.now(UTC)
        self._db.add(tag)
        try:
            await self._db.commit()
        except IntegrityError as exc:
            await self._db.rollback()
            raise ConflictError(
                "A tag with this name already exists.",
                code="TAG_ALREADY_EXISTS",
            ) from exc
        await self._db.refresh(tag)
        return tag

    async def delete_tag(self, *, user_id: uuid.UUID, tag_id: uuid.UUID) -> None:
        tag = await self.get_tag(user_id=user_id, tag_id=tag_id)
        await self._db.delete(tag)
        await self._db.commit()
