# ADR-0002: Modular Monolith Backend Architecture

- **Status:** Accepted
- **Date:** 2026-12-02

## Context
LifeOS spans multiple personal life domains (auth, tasks, calendar, finance, notes, documents, reminders, AI assistant, analytics). Prematurely splitting these into separate microservices adds network latency, distributed transaction complexity, and operational overhead.

## Decision
Adopt a **Modular Monolith** in `apps/api` built with FastAPI, Pydantic v2, async SQLAlchemy 2.x (`asyncpg`), Alembic, PostgreSQL 16 (`pgvector`), Redis 7, and Celery:
- Cross-cutting infrastructure resides in `app/core/`, `app/db/`, and `app/services/`.
- Business domains will reside in isolated vertical packages under `app/modules/<domain>/` starting in Phase 1.
- API route handlers remain thin transport adapters delegating to domain service classes.
- AI integration lives strictly inside `app/services/ai/` and calls authorized domain services—never direct SQL.

## Consequences
- Simple local development and single-database ACID transactions across related life domains.
- Clean module boundaries preserve the option to extract high-throughput workers or services later if needed.
