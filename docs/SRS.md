# Software Requirements Specification (SRS) — LifeOS

**Product:** LifeOS  
**Tagline:** Your Life, Organized.  
**Document Version:** 0.1.0 (Phase 0 Foundation)  
**Status:** Active Specification — Only Phase 0 foundation items are currently implemented.

---

## 1. Product Overview

LifeOS is a cross-platform, AI-powered personal life management SaaS designed for students, professionals, families, and everyday users. It unifies personal productivity, scheduling, finance tracking, knowledge management, document storage, reminders, analytics, and an optional backend-controlled AI assistant across Web, iOS, and Android.

### Core Reliability Principle
LifeOS **must remain 100% functional for all core non-AI features when AI providers are disabled, unconfigured, or unavailable.**

---

## 2. Target User Roles (Planned)

| Role | Description | Planned Phase |
| --- | --- | --- |
| **Standard User** | Individual user managing personal tasks, calendar, finances, notes, documents, and reminders within an isolated personal workspace. | Phase 1+ |
| **Family / Household Member** *(future)* | User participating in explicitly shared household spaces (e.g., shared calendars or budgets) with strict role-scoped access control. | Future / Post-MVP |
| **Platform Administrator** *(internal)* | Internal operator with audited, least-privilege operational access (never raw access to private user content without explicit consent/legal workflow). | Phase 8 |

> **Phase 0 Implementation Status:** No user accounts, authentication, or RBAC tables exist yet. All user roles above are planned starting in Phase 1.

---

## 3. Functional Requirements

### 3.1 Phase 0 — Project Foundation *(Implemented)*
- **FR-001:** Monorepo workspace supporting independent execution of Web (`apps/web`), Mobile (`apps/mobile`), and Backend (`apps/api`).
- **FR-002:** Shared TypeScript contracts, Zod schemas, typed HTTP client, and centralized Burgundy Luxe design tokens.
- **FR-003:** FastAPI backend with `/api/v1` versioning, OpenAPI specification, structured logging, centralized error envelopes, and liveness/database/readiness health endpoints.
- **FR-004:** PostgreSQL 16 (with `pgvector`) and Redis 7 local development infrastructure via Docker Compose.
- **FR-005:** Responsive Web application shell and Mobile Expo Router shell implementing Light (default) and Dark Burgundy Luxe themes with local preference persistence.

### 3.2 Planned Functional Modules *(Not Yet Implemented)*
- **FR-100 Identity & Account Management (Phase 1):** Registration, login, JWT/refresh token rotation, password recovery, session management, user profile & synced theme preferences.
- **FR-200 Productivity & Tasks (Phase 2):** Projects, tasks, subtasks, priorities, due dates, recurrence, tags, filtering, and completion history.
- **FR-210 Calendar & Scheduling (Phase 2):** Events, time blocks, recurring schedules, timezone-aware views, and task-to-calendar linking.
- **FR-300 Personal Finance (Phase 3):** Accounts, income/expense transactions, categories, budgets, recurring bills, and net-worth/cashflow summaries.
- **FR-400 Notes & Knowledge Management (Phase 4):** Structured notes, notebooks/tags, full-text search, and future semantic indexing via `pgvector`.
- **FR-410 Document Management (Phase 4):** Secure file upload, metadata tagging, retention rules, and background text extraction via Celery.
- **FR-500 Reminders & Notifications (Phase 5):** Time-based and event-driven reminders delivered via in-app, web, email, and Expo Push Notifications.
- **FR-600 AI Personal Assistant (Phase 6):** Backend-controlled tool-calling assistant that queries and acts exclusively through authorized domain services, requiring explicit user confirmation for destructive or consequential mutations, plus pgvector RAG over user-owned notes/documents.
- **FR-700 Analytics & Insights (Phase 7):** Cross-domain summaries (task completion trends, spending vs. budget, schedule load) computed server-side.

---

## 4. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| **Security & Isolation** | All user-owned records scoped to authenticated `user_id` derived strictly from verified credentials—never client-supplied user IDs. AI credentials remain strictly backend-only. |
| **Availability & Graceful Degradation** | Core CRUD workflows must succeed when `AI_ENABLED=false` or OpenAI API is unreachable. |
| **Cross-Platform Consistency** | Web, iOS, and Android share semantic design tokens (`@lifeos/ui-tokens`) and API contracts (`@lifeos/types`, `@lifeos/schemas`). |
| **Maintainability** | Modular monolith backend; clear separation between API route handlers, domain services, and persistence; Alembic migrations for all schema changes. |
| **Accessibility** | WCAG AA text contrast across Burgundy Luxe Light and Dark themes; semantic HTML and keyboard focus rings on Web; accessible roles/labels on Mobile. |
| **Observability** | Structured JSON/console logs correlated via `X-Request-ID` headers; liveness and dependency readiness probes. |
| **Performance Targets (Future)** | P95 API read latency < 250ms under normal load; background heavy jobs (OCR, embeddings, digests) offloaded to Celery workers. |
