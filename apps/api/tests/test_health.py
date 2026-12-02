from __future__ import annotations

from unittest.mock import AsyncMock

import pytest
from httpx import AsyncClient

from app.api.v1.endpoints import health as health_endpoint
from app.core.redis import RedisHealthResult
from app.db.session import DatabaseHealthResult


async def test_health_endpoint_returns_ok(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health")

    assert response.status_code == 200
    assert "X-Request-ID" in response.headers
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "LifeOS API"
    assert payload["ai_enabled"] is False
    assert "timestamp" in payload


async def test_database_health_connected(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        health_endpoint,
        "check_db_connection",
        AsyncMock(return_value=DatabaseHealthResult(connected=True, latency_ms=2.4)),
    )

    response = await client.get("/api/v1/health/db")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"]["status"] == "connected"
    assert payload["database"]["latency_ms"] == 2.4


async def test_database_health_disconnected_returns_503(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        health_endpoint,
        "check_db_connection",
        AsyncMock(
            return_value=DatabaseHealthResult(
                connected=False, latency_ms=None, detail="Connection refused"
            )
        ),
    )

    response = await client.get("/api/v1/health/db")

    assert response.status_code == 503
    payload = response.json()
    assert payload["status"] == "error"
    assert payload["database"]["status"] == "disconnected"


async def test_readiness_endpoint_checks_db_and_redis(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        health_endpoint,
        "check_db_connection",
        AsyncMock(return_value=DatabaseHealthResult(connected=True, latency_ms=1.8)),
    )
    monkeypatch.setattr(
        health_endpoint,
        "check_redis_connection",
        AsyncMock(return_value=RedisHealthResult(connected=True, latency_ms=0.9)),
    )

    response = await client.get("/api/v1/health/ready")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"]["status"] == "connected"
    assert payload["redis"]["status"] == "connected"


async def test_not_found_returns_standard_error_envelope(client: AsyncClient) -> None:
    response = await client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    payload = response.json()
    assert "error" in payload
    assert payload["error"]["code"] == "HTTP_404"
    assert payload["error"]["request_id"] == response.headers["X-Request-ID"]


async def test_openapi_schema_is_exposed(client: AsyncClient) -> None:
    response = await client.get("/api/v1/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == "LifeOS API"
    assert "/api/v1/health" in schema["paths"]
    assert "/api/v1/health/db" in schema["paths"]
