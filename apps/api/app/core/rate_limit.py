from __future__ import annotations

import time
from collections import defaultdict

from fastapi import Request

from app.core.config import Settings, get_settings
from app.core.exceptions import RateLimitError
from app.core.logging import get_logger
from app.core.redis import get_redis_client

logger = get_logger(__name__)

# In-memory fallback bucket store used when Redis is unavailable (e.g., isolated unit tests)
_memory_buckets: dict[str, list[float]] = defaultdict(list)


def reset_memory_rate_limiter() -> None:
    """Clear in-memory rate limit buckets (intended for test isolation)."""
    _memory_buckets.clear()


def get_client_ip(request: Request) -> str:
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        first_hop = forwarded_for.split(",")[0].strip()
        if first_hop:
            return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


async def enforce_rate_limit(
    *,
    scope: str,
    identifier: str,
    max_requests: int,
    window_seconds: int,
    settings: Settings | None = None,
) -> None:
    """Enforce a fixed/sliding window rate limit backed by Redis with safe in-memory fallback."""
    resolved = settings or get_settings()
    if not resolved.auth_rate_limit_enabled:
        return

    key = f"lifeos:ratelimit:{scope}:{identifier}"

    if resolved.app_env != "test":
        try:
            redis = get_redis_client()
            async with redis.pipeline(transaction=True) as pipe:
                pipe.incr(key)
                pipe.ttl(key)
                results = await pipe.execute()

            current_count = int(results[0])
            ttl = int(results[1])

            if current_count == 1 or ttl < 0:
                await redis.expire(key, window_seconds)
                ttl = window_seconds

            if current_count > max_requests:
                raise RateLimitError(
                    "Too many authentication attempts. Please wait and try again.",
                    retry_after=max(1, ttl),
                )
            return
        except RateLimitError:
            raise
        except Exception as exc:  # noqa: BLE001
            logger.warning("rate_limiter_redis_fallback", scope=scope, error=str(exc))

    # In-memory sliding window fallback
    now = time.monotonic()
    cutoff = now - window_seconds
    bucket = [ts for ts in _memory_buckets[key] if ts > cutoff]
    if len(bucket) >= max_requests:
        _memory_buckets[key] = bucket
        retry_after = max(1, int(window_seconds - (now - bucket[0])))
        raise RateLimitError(
            "Too many authentication attempts. Please wait and try again.",
            retry_after=retry_after,
        )
    bucket.append(now)
    _memory_buckets[key] = bucket
