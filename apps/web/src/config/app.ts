import { APP_NAME, APP_TAGLINE, PLANNED_MODULES } from "@lifeos/shared";
import { env } from "./env";

export const appConfig = {
  name: env.NEXT_PUBLIC_APP_NAME || APP_NAME,
  tagline: APP_TAGLINE,
  environment: env.NEXT_PUBLIC_APP_ENV,
  apiBaseUrl: env.NEXT_PUBLIC_API_BASE_URL,
  phase: "Phase 1 — Identity & Authentication",
  plannedModules: PLANNED_MODULES,
} as const;
