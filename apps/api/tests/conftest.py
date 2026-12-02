from __future__ import annotations

from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings, get_settings
from app.core.rate_limit import reset_memory_rate_limiter
from app.db.session import get_db
from app.main import create_app
from app.modules.users.models import User


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        app_env="test",
        app_debug=False,
        log_level="WARNING",
        ai_enabled=False,
        openai_api_key=None,
        auth_cookie_secure=False,
        auth_rate_limit_enabled=True,
        auth_rate_limit_login_max=5,
        auth_rate_limit_register_max=50,
        auth_rate_limit_refresh_max=50,
    )


@pytest.fixture(autouse=True)
def clear_rate_limiter() -> None:
    reset_memory_rate_limiter()


@pytest.fixture
async def db_session(test_settings: Settings) -> AsyncIterator[AsyncSession]:
    engine = create_async_engine(test_settings.database_url, pool_pre_ping=True)
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        yield session
    await engine.dispose()


@pytest.fixture
async def client(test_settings: Settings) -> AsyncIterator[AsyncClient]:
    engine = create_async_engine(test_settings.database_url, pool_pre_ping=True)
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    application = create_app(test_settings)

    async def override_get_db() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    application.dependency_overrides[get_db] = override_get_db
    application.dependency_overrides[get_settings] = lambda: test_settings

    transport = ASGITransport(app=application)
    async with AsyncClient(transport=transport, base_url="http://testserver") as async_client:
        yield async_client

    # Clean up test accounts created during this test run
    try:
        async with factory() as cleanup_session:
            await cleanup_session.execute(
                delete(User).where(User.email.like("%@lifeos-test.example.com"))
            )
            await cleanup_session.commit()
    except Exception:  # noqa: BLE001
        pass
    await engine.dispose()
