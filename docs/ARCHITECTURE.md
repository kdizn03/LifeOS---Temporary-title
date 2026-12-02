# System Architecture — LifeOS

**Document Version:** 0.1.0 (Phase 0 Foundation)

---

## 1. Architectural Style

LifeOS uses a **pnpm + Turborepo monorepo** paired with a **Python FastAPI Modular Monolith** backend.

Key architectural tenets:
1. **Modular monolith over premature microservices:** All backend domain modules live inside `apps/api/app/modules/` with strict internal service boundaries, sharing one PostgreSQL database and one deployment unit until scale explicitly demands extraction.
2. **Independent executability:** `apps/web`, `apps/mobile`, and `apps/api` can each be started, linted, typechecked, and tested independently.
3. **Single source of truth for contracts and tokens:** Web and mobile consume shared TypeScript types, Zod schemas, typed API client, and Burgundy Luxe design tokens from `packages/*`.
4. **Backend-controlled AI:** All OpenAI SDK calls, prompt assembly, tool execution, and future `pgvector` retrieval happen solely inside `apps/api`. Neither web nor mobile ever receives AI provider keys.

---

## 2. Monorepo Structure

The monorepo is initialized directly at the repository root (avoiding an extra nested `lifeos/` wrapper directory):

```text
.
├── apps/
│   ├── web/              # Next.js 15 App Router, React 19, Tailwind CSS, shadcn/ui
│   ├── mobile/           # Expo SDK 53, Expo Router, React Native, TypeScript
│   └── api/              # Python 3.12+, FastAPI, SQLAlchemy 2, Alembic, Redis, Celery
├── packages/
│   ├── config/           # Shared tsconfig presets
│   ├── ui-tokens/        # Burgundy Luxe colors, typography, spacing, radii, CSS vars
│   ├── types/            # Shared TypeScript API/domain interfaces
│   ├── schemas/          # Shared Zod validation schemas
│   ├── shared/           # Shared pure TS constants & utility functions
│   └── api-client/       # Platform-agnostic typed /api/v1 fetch client
├── infrastructure/       # Local Postgres init SQL and infrastructure docs
├── docs/                 # SRS, Architecture, DB, API, Security, Design System, Roadmap, ADRs
├── docker-compose.yml    # PostgreSQL 16 (pgvector) + Redis 7
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 3. Application Boundaries

### 3.1 Web Application (`apps/web`)
- **Framework:** Next.js 15 App Router + React 19 + TypeScript strict mode.
- **Styling & UI:** Tailwind CSS v3.4 consuming CSS variables from `@lifeos/ui-tokens/css`, paired with `shadcn/ui` primitives and self-hosted `@fontsource-variable/inter` (preventing offline build failures while guaranteeing Inter typography).
- **State & Data:** TanStack Query for server state; React Hook Form + Zod (`@hookform/resolvers`) prepared for Phase 1+ forms; Zod environment validation (`src/config/env.ts`).
- **Testing:** Vitest + React Testing Library for unit/component tests; Playwright configured for E2E flows.

### 3.2 Mobile Application (`apps/mobile`)
- **Framework:** Expo SDK 53 + Expo Router + React Native (iOS & Android) + React 19 + TypeScript strict mode.
- **Styling & Theme:** `ThemeProvider` consuming `@lifeos/ui-tokens` directly and persisting user preference in `expo-secure-store`.
- **Platform Services:** `src/services/storage.ts` (`expo-secure-store`), `src/services/notifications.ts` (`expo-notifications` handler & Android channel), `src/services/api.ts` (`@lifeos/api-client`), `src/providers/QueryProvider.tsx` (TanStack Query), `src/lib/forms.ts` (React Hook Form + Zod).
- **Monorepo Resolution:** `metro.config.js` watches the workspace root and `.npmrc` sets `node-linker=hoisted` for reliable Metro bundling in pnpm workspaces.

### 3.3 Backend API (`apps/api`)
- **Framework:** FastAPI + Pydantic v2 + Uvicorn.
- **Core Layer (`app/core/`):** Environment settings (`pydantic-settings`), `structlog` structured logging, centralized exception handlers, async Redis client, and Celery application setup.
- **API Layer (`app/api/v1/`):** Versioned HTTP routers (`/api/v1`). Route handlers remain thin and delegate logic to domain services.
- **Database Layer (`app/db/`):** Async SQLAlchemy 2.x engine/session (`asyncpg`), declarative `Base` with constraint naming conventions, reusable UUID/timestamp mixins, and async Alembic migrations.
- **Domain Modules (`app/modules/`):** Reserved for Phase 1+ vertical slices (`auth`, `tasks`, `calendar`, `finance`, `notes`, `documents`, `notifications`, `ai_assistant`, `analytics`). Each module will encapsulate its own `models.py`, `schemas.py`, `repository.py`, `service.py`, and `router.py`.
- **Services Layer (`app/services/`):** Cross-cutting gateways such as `app/services/ai/client.py` (backend-only OpenAI SDK wrapper with tool definitions and degraded-mode protection).

---

## 4. Communication Patterns

```mermaid
flowchart LR
    Web["Web App\n(Next.js 15)"] -->|"HTTPS / JSON\n/api/v1"| API["FastAPI Backend\n(Modular Monolith)"]
    Mobile["Mobile App\n(Expo iOS/Android)"] -->|"HTTPS / JSON\n/api/v1"| API
    API -->|"Async SQLAlchemy 2\n(asyncpg)"| PG[("PostgreSQL 16\n+ pgvector")]
    API -->|"redis.asyncio"| Redis[("Redis 7")]
    API -->|"Task Dispatch"| Celery["Celery Workers\n(Phase 4/5+)"]
    Celery --> PG
    Celery --> Redis
    API -->|"Backend-Only SDK\n(Phase 6+)"| OpenAI["OpenAI API\n(Optional)"]
```

- **Synchronous Requests:** Web and Mobile communicate exclusively with FastAPI over versioned REST endpoints (`/api/v1/...`) using `@lifeos/api-client`.
- **Asynchronous Processing:** Redis acts as the broker and result backend for Celery workers (configured in Phase 0; task queues activated when document processing, scheduled reminders, and embeddings arrive in Phases 4–6).
- **AI Tool Calling (Planned Phase 6):** The AI orchestrator calls registered backend tools that wrap authorized domain services—never executing raw SQL or bypassing user ownership checks.

---

## 5. Architecture Decision Records

See `docs/decisions/` for formal ADRs:
- [ADR-0001: Monorepo and Tooling Choices](decisions/ADR-0001-monorepo-and-tooling.md)
- [ADR-0002: Modular Monolith Backend Architecture](decisions/ADR-0002-modular-monolith-backend.md)
- [ADR-0003: Burgundy Luxe Centralized Design Tokens](decisions/ADR-0003-burgundy-luxe-design-tokens.md)
