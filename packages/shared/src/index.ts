/**
 * Shared constants and pure utilities for LifeOS web and mobile clients.
 */

export const APP_NAME = "LifeOS" as const;
export const APP_TAGLINE = "Your Life, Organized." as const;
export const API_VERSION = "v1" as const;
export const API_V1_PATH = "/api/v1" as const;
export const THEME_STORAGE_KEY = "lifeos.theme.preference" as const;
export const ACCESS_TOKEN_STORAGE_KEY = "lifeos.auth.access_token" as const;
export const REFRESH_TOKEN_STORAGE_KEY = "lifeos.auth.refresh_token" as const;
export const CSRF_COOKIE_NAME = "lifeos_csrf_token" as const;

export const PLANNED_MODULES = [
  { id: "tasks", label: "Tasks", phase: "Phase 2" },
  { id: "calendar", label: "Calendar", phase: "Phase 2" },
  { id: "finance", label: "Finance", phase: "Phase 3" },
  { id: "notes", label: "Notes", phase: "Phase 4" },
  { id: "documents", label: "Documents", phase: "Phase 4" },
  { id: "reminders", label: "Reminders", phase: "Phase 5" },
  { id: "assistant", label: "AI Assistant", phase: "Phase 6" },
  { id: "insights", label: "Insights", phase: "Phase 7" },
] as const;

export function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function formatLatency(latencyMs: number | null | undefined): string {
  if (latencyMs === null || latencyMs === undefined || Number.isNaN(latencyMs)) {
    return "—";
  }
  return `${latencyMs.toFixed(1)} ms`;
}

export function assertNever(value: never, message = "Unexpected value"): never {
  throw new Error(`${message}: ${String(value)}`);
}
