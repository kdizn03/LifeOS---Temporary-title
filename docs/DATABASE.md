# Database Architecture — LifeOS

**Document Version:** 0.3.0 (Phase 2 Productivity)  
**Database Engine:** PostgreSQL 16 (`pgvector/pgvector:pg16`, local host port `5433` → container `5432`)  
**ORM & Migrations:** SQLAlchemy 2.x (Async + `asyncpg`) and Alembic

---

## 1. Current Implementation State (Phases 1 & 2)

- PostgreSQL 16 runs via Docker Compose with `pgcrypto` and `vector` (`pgvector`) extensions enabled by `infrastructure/postgres/init.sql`.
- **Migration `0001_phase1_identity_auth`** creates `users`, `user_settings`, and `sessions`.
- **Migration `0002_phase2_productivity`** (`apps/api/app/db/migrations/versions/20261203_0002_phase2_productivity.py`, reversible) creates:
  - `categories` (unique `(user_id, lower(name))` functional index)
  - `tags` (unique `(user_id, lower(name))` functional index)
  - `projects` (`status` check constraint, `archived_at`, indexed `user_id`/`status`/`due_date`)
  - `tasks` (`status`/`priority`/`no_self_parent` checks, FK to `projects`, `categories`, self-FK `parent_task_id` CASCADE, `archived_at`, `completed_at`, `position`)
  - `task_tags` (composite PK `(task_id, tag_id)` with CASCADE)
  - `calendar_events` (`end_at >= start_at` check, optional `project_id`/`task_id` FKs, range index `(user_id, start_at, end_at)`)
  - `reminders` (`status` check `pending|completed|dismissed`, optional `task_id`/`event_id` CASCADE FKs, `(user_id, status, remind_at)` index)

> **Scope Note:** Finance, notes, documents, and AI tables remain planned for Phases 3–6 and do not exist yet.

---

## 2. Database Principles

1. **PostgreSQL as the single relational & vector store:** No second database system.
2. **All schema changes via Alembic migrations:** Every migration supports clean `upgrade()` and `downgrade()`.
3. **Strict tenant/user isolation:** Every user-owned table includes a non-null indexed `user_id` foreign key referencing `users.id`, enforced in services/repositories.
4. **UTC timestamps & UUID primary keys:** All entities inherit `UUIDPrimaryKeyMixin` and `TimestampMixin`.
5. **No plaintext secrets in DB:** Passwords are stored strictly as Argon2id PHC strings and refresh tokens strictly as SHA-256 hex digests.

---

## 3. Entity Relationships (Phase 1 Implemented + Planned Phases 2–6)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : owns
    USERS ||--|| USER_SETTINGS : has
    USERS ||--o{ PROJECTS : "owns (Phase 2)"
    USERS ||--o{ TASKS : "owns (Phase 2)"
    USERS ||--o{ CALENDAR_EVENTS : "owns (Phase 2)"
    USERS ||--o{ FINANCIAL_ACCOUNTS : "owns (Phase 3)"
    USERS ||--o{ NOTES : "authors (Phase 4)"
    USERS ||--o{ DOCUMENTS : "uploads (Phase 4)"
    USERS ||--o{ REMINDERS : "schedules (Phase 5)"
    USERS ||--o{ AI_CONVERSATIONS : "initiates (Phase 6)"
```

---

## 4. Migration Workflow

```bash
cd apps/api

# Apply all migrations
uv run alembic upgrade head

# Inspect current revision
uv run alembic current

# Roll back one revision
uv run alembic downgrade -1
```
