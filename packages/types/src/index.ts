/**
 * Shared TypeScript contracts for LifeOS Web, Mobile, and API integration.
 */

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export type ServiceStatus = "ok" | "degraded" | "error";

export interface HealthResponse {
  status: ServiceStatus;
  service: string;
  version: string;
  environment: string;
  ai_enabled: boolean;
  timestamp: string;
}

export interface DependencyCheck {
  status: "connected" | "disconnected";
  latency_ms: number | null;
  detail?: string | null;
}

export interface DatabaseHealthResponse {
  status: ServiceStatus;
  database: DependencyCheck;
  timestamp: string;
}

export interface ReadinessResponse {
  status: ServiceStatus;
  database: DependencyCheck;
  redis: DependencyCheck;
  timestamp: string;
}

export interface ApiErrorDetail {
  field?: string | null;
  message: string;
  type?: string | null;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    request_id?: string | null;
    details?: ApiErrorDetail[];
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
