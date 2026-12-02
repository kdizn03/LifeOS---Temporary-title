# LifeOS Local Infrastructure

This directory contains infrastructure configuration for local development services.

## Services

| Service | Image | Default Port | Persistence | Purpose |
| --- | --- | --- | --- | --- |
| `postgres` | `pgvector/pgvector:pg16` | `5433` (maps to container `5432`) | `lifeos_postgres_data` volume | Primary relational database (PostgreSQL 16 + `pgvector` + `pgcrypto`) |
| `redis` | `redis:7-alpine` | `6379` | `lifeos_redis_data` volume (AOF enabled) | Cache, rate limiting (future), and Celery broker/result backend |

## Prerequisites

1. Docker Desktop (or Docker Engine with Compose v2) running locally.
2. Copy `.env.example` to `.env` in the repository root and set `POSTGRES_PASSWORD`.

## Common Commands

```bash
# Start PostgreSQL and Redis in detached mode
docker compose up -d

# Check container status and health
docker compose ps

# Follow service logs
docker compose logs -f

# Stop services while preserving persistent volumes
docker compose down

# Stop services and wipe local data volumes (destructive!)
docker compose down -v
```

## Notes

- `POSTGRES_PASSWORD` is intentionally required in `docker-compose.yml` (`${POSTGRES_PASSWORD:?...}`) so no hardcoded password is embedded in Compose configuration.
- `infrastructure/postgres/init.sql` runs automatically on first database initialization to enable `pgcrypto` and `vector` (`pgvector`).
