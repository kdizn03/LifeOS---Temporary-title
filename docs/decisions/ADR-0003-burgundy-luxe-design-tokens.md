# ADR-0003: Burgundy Luxe Centralized Design Tokens

- **Status:** Accepted
- **Date:** 2026-12-02

## Context
LifeOS must maintain a cohesive, warm, minimal visual identity ("Burgundy Luxe") across Web (Tailwind CSS + shadcn/ui) and Mobile (React Native / Expo) with Light mode as default and full Dark mode support (avoiding pure `#000000` black).

## Decision
Centralize all palette, semantic color, typography scale, spacing, radii, and shadow definitions in `packages/ui-tokens` (`@lifeos/ui-tokens`):
- **Web:** Consumes `@lifeos/ui-tokens/css` defining RGB triplet CSS custom properties (`--background`, `--sidebar`, `--card`, `--primary`, etc.) mapped directly in `apps/web/tailwind.config.ts` so Tailwind opacity modifiers work while preserving exact hex parity.
- **Mobile:** Consumes typed semantic theme objects (`themes.light`, `themes.dark`) directly via `ThemeProvider` in `apps/mobile/src/theme/ThemeProvider.tsx`.
- **Persistence:** Phase 0 stores `light | dark | system` preference locally (`localStorage` on web, `expo-secure-store` on mobile) under `THEME_STORAGE_KEY`, designed to synchronize with user profile preferences in Phase 1.

## Consequences
- Zero hardcoded hex drift between web and mobile apps.
- Updating a brand or semantic color happens in one package and propagates automatically.
