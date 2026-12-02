# Database Architecture — LifeOS

**Document Version:** 0.2.0 (Phase 1 Identity & Authentication)  
**Database Engine:** PostgreSQL 16 (`pgvector/pgvector:pg16`, local host port `5433` → container `5432`)  
**ORM & Migrations:** SQLAlchemy 2.x (Async + `asyncpg`) and Alembic

---

## 1. Current Implementation State (Phase 1)

- PostgreSQL 16 runs via Docker Compose with `pgcrypto` and `vector` (`pgvector`) extensions enabled by `infrastructure/postgres/init.sql`.
- Reversible Alembic migration `0001_phase1_identity_auth` (`apps/api/app/db/migrations/versions/20261203_0001_phase1_identity_auth.py`) creates the three Phase 1 identity tables:
  1. **`users`** (`apps/api/app/modules/users/models.py`): UUID PK, unique lowercase indexed `email`, Argon2id `password_hash`, `full_name`, `avatar_url`, `is_active`, `email_verified`, `last_login_at`, UTC `created_at` / `updated_at`.
  2. **`user_settings`** (`apps/api/app/modules/users/models.py`): UUID PK, unique indexed `user_id` FK → `users.id` (`ON DELETE CASCADE`), `theme_mode` (`CHECK IN ('light','dark','system')`), `timezone`, `locale`, `week_starts_on` (`CHECK 0..6`), `email_notifications_enabled`, `push_notifications_enabled`, UTC timestamps.
  3. **`sessions`** (`apps/api/app/modules/auth/models.py`): UUID PK, indexed `user_id` FK → `users.id` (`ON DELETE CASCADE`), indexed `token_family_id`, unique indexed SHA-256 `refresh_token_hash`, `replaced_by_session_id` self-FK (`ON DELETE SET NULL`), `client_type` (`CHECK IN ('web','mobile')`), `user_agent`, `ip_address`, indexed `expires_at`, `last_used_at`, indexed `revoked_at`, `revocation_reason`, composite index `ix_sessions_user_id_revoked_at`, UTC timestamps.

> **Scope Note:** Productivity, finance, notes, documents, reminders, and AI tables documented below are planned for Phases 2–6 and do not exist yet.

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
