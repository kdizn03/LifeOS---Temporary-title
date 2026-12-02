from __future__ import annotations

from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Response, status
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.redis import check_redis_connection
from app.db.session import check_db_connection

router = APIRouter(prefix="/health", tags=["Health"])


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded", "error"]
    service: str
    version: str
    environment: str
    ai_enabled: bool
    timestamp: datetime


class DependencyCheckResponse(BaseModel):
    status: Literal["connected", "disconnected"]
    latency_ms: float | None = None
    detail: str | None = None


class DatabaseHealthResponse(BaseModel):
    status: Literal["ok", "degraded", "error"]
    database: DependencyCheckResponse
    timestamp: datetime


class ReadinessResponse(BaseModel):
    status: Literal["ok", "degraded", "error"]
    database: DependencyCheckResponse
    redis: DependencyCheckResponse
    timestamp: datetime


@router.get(
    "",
    response_model=HealthResponse,
    summary="Application liveness check",
    description="Confirms that the LifeOS API process is running and responsive.",
)
async def health_check() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        ai_enabled=settings.is_ai_available,
        timestamp=datetime.now(UTC),
    )


@router.get(
    "/db",
    response_model=DatabaseHealthResponse,
    summary="Database connectivity check",
    description="Verifies live connectivity to PostgreSQL via SQLAlchemy.",
)
async def database_health_check(response: Response) -> DatabaseHealthResponse:
    db_result = await check_db_connection()
    if not db_result.connected:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return DatabaseHealthResponse(
        status="ok" if db_result.connected else "error",
        database=DependencyCheckResponse(
            status="connected" if db_result.connected else "disconnected",
            latency_ms=db_result.latency_ms,
            detail=db_result.detail,
        ),
        timestamp=datetime.now(UTC),
    )


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    summary="Full infrastructure readiness check",
    description="Verifies live connectivity to both PostgreSQL and Redis.",
)
async def readiness_check(response: Response) -> ReadinessResponse:
    db_result = await check_db_connection()
    redis_result = await check_redis_connection()

    if db_result.connected and redis_result.connected:
        overall: Literal["ok", "degraded", "error"] = "ok"
    elif db_result.connected or redis_result.connected:
        overall = "degraded"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    else:
        overall = "error"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return ReadinessResponse(
        status=overall,
        database=DependencyCheckResponse(
            status="connected" if db_result.connected else "disconnected",
            latency_ms=db_result.latency_ms,
            detail=db_result.detail,
        ),
        redis=DependencyCheckResponse(
            status="connected" if redis_result.connected else "disconnected",
            latency_ms=redis_result.latency_ms,
            detail=redis_result.detail,
        ),
        timestamp=datetime.now(UTC),
    )
