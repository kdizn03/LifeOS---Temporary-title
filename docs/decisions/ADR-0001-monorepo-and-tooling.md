# ADR-0001: Monorepo Layout and Tooling Choices

- **Status:** Accepted
- **Date:** 2026-12-02

## Context
LifeOS ships three independently executable applications (`apps/web`, `apps/mobile`, `apps/api`) plus shared TypeScript contracts, Zod validation schemas, API client logic, and Burgundy Luxe design tokens.

## Decisions
1. **Repository Root as Monorepo Root:** Place `apps/`, `packages/`, `docs/`, `infrastructure/`, `docker-compose.yml`, `pnpm-workspace.yaml`, and `turbo.json` directly in the workspace root rather than inside a redundant nested `lifeos/` directory.
2. **pnpm Workspaces + Turborepo (JIT Internal Packages):** Shared TypeScript packages export source directly (`./src/index.ts`), transpiled by Next.js (`transpilePackages`) and Expo Metro (`watchFolders`). Each package maintains independent `typecheck` scripts.
3. **Hoisted `node_modules` via `.npmrc` (`node-linker=hoisted`):** Selected to guarantee reliable Metro bundler resolution for Expo SDK 53 in a pnpm workspace on Windows and macOS/Linux.
4. **React 19 Alignment Across Web & Mobile:** Selected Next.js 15 (`^15.5.0`) + Expo SDK 53 (`~53.0.9`) so both apps run on React 19 (`19.0.0`), avoiding dual-React resolution conflicts in the monorepo.
5. **Self-Hosted Inter Font (`@fontsource-variable/inter`):** Used instead of build-time Google Fonts network fetching so `next build` succeeds reliably in offline/sandboxed CI environments while still delivering authentic Inter typography.
6. **Python Environment Management:** `apps/api` uses standard PEP 621 `pyproject.toml` (compatible with `uv` and `pip`) targeting Python `>=3.12`.

## Consequences
- Fast single-command dependency install and Turborepo task caching across JS/TS packages.
- Backend Python tooling remains cleanly isolated inside `apps/api` so it can be run or containerized independently.
