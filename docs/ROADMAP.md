# Product & Engineering Roadmap — LifeOS

**Document Version:** 0.1.0

---

## Phase 0 — Project Foundation & Architecture *(Completed)*
- pnpm + Turborepo monorepo (`apps/web`, `apps/mobile`, `apps/api`, `packages/*`).
- Shared packages (`config`, `ui-tokens`, `types`, `schemas`, `shared`, `api-client`).
- Burgundy Luxe Light & Dark design tokens and theme switching on Web and Mobile.
- FastAPI backend foundation with SQLAlchemy 2, Alembic, PostgreSQL, Redis, Celery, OpenAI gateway stub, structured logging, centralized errors, and `/api/v1/health*` endpoints.
- Docker Compose local PostgreSQL (`pgvector`) + Redis infrastructure.
- Initial testing foundations (Pytest, HTTPX, Vitest, Playwright) and comprehensive architecture docs.

## Phase 1 — Identity, Authentication & User Profiles *(Completed)*
- User registration, login, logout, logout-all, and Argon2id password hashing.
- Short-lived HS256 JWT access tokens with live session validation, SHA-256 refresh token rotation, and reuse family revocation.
- Redis-backed authentication rate limiting and Web double-submit CSRF + HttpOnly refresh cookie protection.
- Reversible Alembic migration `0001_phase1_identity_auth` (`users`, `user_settings`, `sessions`).
- User profile & settings endpoints (`/api/v1/users/me`, `/api/v1/users/me/settings`) with strict ownership isolation.
- Web (`/login`, `/register`, `/settings`, `AuthProvider`, `ProtectedRoute`) and Mobile (`(auth)` / `(app)` Expo Router groups, `expo-secure-store`, automatic session refresh) integration with synced Burgundy Luxe theme preferences.

## Phase 2 — Productivity: Tasks, Projects, Calendar, Reminders & Dashboard *(Completed)*
- Reversible Alembic migration `0002_phase2_productivity` creating `categories`, `tags`, `projects`, `tasks`, `task_tags`, `calendar_events`, and `reminders`.
- Full user-scoped `/api/v1` productivity endpoints with multi-hop subtask cycle prevention, case-insensitive duplicate category/tag protection, relationship ownership validation, date-range calendar feed, reminder status transitions, and productivity dashboard aggregation (zero AI dependency).
- Web productivity pages (`/dashboard`, `/tasks`, `/tasks/[taskId]`, `/projects`, `/projects/[projectId]`, `/calendar`, `/reminders`, `/settings/categories`) and Mobile Expo Router screens (`Dashboard`, `Tasks`, `Task Details`, `Projects`, `Project Details`, `Calendar`, `Reminders`).

## Phase 3 — Personal Finance Management *(Next)*
- Financial accounts, categories, income/expense transactions, and monthly budgets.
- Recurring bills and decimal-exact aggregation queries (`NUMERIC(14, 2)`).
- Cashflow and budget progress views across Web and Mobile.

## Phase 4 — Notes & Document Management
- Rich/Markdown personal notes with tags, notebooks, and PostgreSQL full-text search.
- Secure document upload, object storage integration, metadata management, and Celery background text extraction.

## Phase 5 — Reminders & Notifications
- Scheduled reminder engine powered by Celery Beat + Redis.
- Expo Push Notifications integration for iOS and Android plus in-app notification center.
- Quiet hours and channel preferences.

## Phase 6 — AI Personal Assistant & RAG
- Backend tool-calling orchestrator built on `app/services/ai/` invoking authorized domain services.
- Mandatory user confirmation workflow for destructive or consequential operations.
- `pgvector` embedding pipeline (Celery) and user-isolated semantic retrieval over notes and documents.
- Explicit degraded-mode UI when AI is disabled or rate-limited.

## Phase 7 — Analytics & Insights
- Cross-domain personal dashboards (productivity velocity, budget adherence, focus hours).
- Periodic weekly/monthly summary generation.

## Phase 8 — Production Readiness & Hardening
- CI/CD pipelines, automated migrations, container hardening, observability (metrics/tracing), security audit, load testing, and App Store / Play Store release pipelines.
