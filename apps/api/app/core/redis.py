from __future__ import annotations

import time
from dataclasses import dataclass

from redis.asyncio import Redis

from app.core.config import get_settings

_redis_client: Redis | None = None


@dataclass(frozen=True)
class RedisHealthResult:
    connected: bool
    latency_ms: float | None
    detail: str | None = None


def get_redis_client() -> Redis:
    global _redis_client
    if _redis_client is None:
        settings = get_settings()
        _redis_client = Redis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=3,
            socket_timeout=3,
        )
    return _redis_client


async def close_redis_client() -> None:
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


async def check_redis_connection() -> RedisHealthResult:
    client = get_redis_client()
    started = time.perf_counter()
    try:
        pong = await client.ping()
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        if pong:
            return RedisHealthResult(connected=True, latency_ms=elapsed_ms)
        return RedisHealthResult(
            connected=False, latency_ms=elapsed_ms, detail="Unexpected PING reply"
        )
    except Exception as exc:  # noqa: BLE001
        return RedisHealthResult(connected=False, latency_ms=None, detail=str(exc))
