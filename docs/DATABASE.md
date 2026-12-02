# Database Architecture — LifeOS

**Document Version:** 0.1.0 (Phase 0 Foundation)  
**Database Engine:** PostgreSQL 16 (`pgvector/pgvector:pg16`)  
**ORM & Migrations:** SQLAlchemy 2.x (Async + `asyncpg`) and Alembic

---

## 1. Phase 0 Implementation State

In Phase 0, the database infrastructure and ORM/migration toolchain are configured and verified:
- Docker Compose runs PostgreSQL 16 with persistent volume `lifeos_postgres_data`.
- `infrastructure/postgres/init.sql` enables `pgcrypto` and `vector` (`pgvector`) on initial database bootstrap.
- `apps/api/app/db/base.py` defines the SQLAlchemy 2.x `Base` with deterministic PostgreSQL naming conventions (`pk_`, `fk_`, `uq_`, `ix_`, `ck_`) plus `UUIDPrimaryKeyMixin` and `TimestampMixin`.
- `apps/api/app/db/session.py` configures the async connection pool and `check_db_connection()` used by `GET /api/v1/health/db`.
- `apps/api/app/db/migrations/env.py` configures async Alembic migrations reading `DATABASE_URL` from `app.core.config.get_settings()`.

> **Important:** No business tables or Alembic revision files exist in Phase 0. The schema below documents the planned relational design starting in Phase 1.

---

## 2. Database Principles

1. **PostgreSQL as the single relational & vector store:** No second database system (no Supabase, no Prisma, no separate vector DB in MVP).
2. **All schema changes via Alembic migrations:** Manual schema edits in production are forbidden; every migration must support clean `upgrade()` and `downgrade()`.
3. **Strict tenant/user isolation:** Every user-owned table includes a non-null indexed `user_id` foreign key referencing `users.id` with explicit ownership filtering enforced in the service/repository layer.
4. **UTC timestamps & UUID primary keys:** All entities use `UUID` primary keys and timezone-aware UTC `created_at` / `updated_at` timestamps.
5. **Financial precision:** Monetary amounts use `NUMERIC(14, 2)` with explicit ISO-4217 currency codes—never binary floating-point types.

---

## 3. Planned Domain Entity Relationships (Phases 1–6)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : owns
    USERS ||--o{ USER_PREFERENCES : has
    USERS ||--o{ PROJECTS : owns
    USERS ||--o{ TASKS : owns
    PROJECTS ||--o{ TASKS : groups
    USERS ||--o{ CALENDAR_EVENTS : owns
    USERS ||--o{ FINANCIAL_ACCOUNTS : owns
    FINANCIAL_ACCOUNTS ||--o{ TRANSACTIONS : records
    USERS ||--o{ BUDGETS : defines
    USERS ||--o{ NOTES : authors
    USERS ||--o{ DOCUMENTS : uploads
    USERS ||--o{ REMINDERS : schedules
    USERS ||--o{ AI_CONVERSATIONS : initiates
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
    NOTES ||--o{ EMBEDDING_CHUNKS : indexed_into
    DOCUMENTS ||--o{ EMBEDDING_CHUNKS : indexed_into
```

### Planned Table Overview

| Phase | Tables | Key Purpose |
| --- | --- | --- |
| **Phase 1** | `users`, `user_sessions`, `user_preferences` | Identity, hashed credentials, refresh session tracking, synced theme/timezone preferences |
| **Phase 2** | `projects`, `tasks`, `calendar_events` | Task hierarchy, recurrence metadata, time-blocked events |
| **Phase 3** | `financial_accounts`, `transaction_categories`, `transactions`, `budgets` | Personal finance ledger, monthly budgets, recurring bills |
| **Phase 4** | `notes`, `note_tags`, `documents` | Knowledge management and object-storage-backed document metadata |
| **Phase 5** | `reminders`, `notification_deliveries`, `device_push_tokens` | Scheduled reminders, Expo push tokens, delivery audit log |
| **Phase 6** | `ai_conversations`, `ai_messages`, `ai_action_confirmations`, `embedding_chunks` | Tool-calling audit trail, destructive-action confirmations, `pgvector` embeddings (`VECTOR(1536)`) |

---

## 4. Migration Workflow (Phase 1+)

```bash
cd apps/api

# Create a new migration after adding SQLAlchemy models
uv run alembic revision --autogenerate -m "create_users_table"

# Apply migrations to local PostgreSQL
uv run alembic upgrade head

# Roll back one revision
uv run alembic downgrade -1
```
