/**
 * Shared TypeScript contracts for LifeOS Web, Mobile, and API integration.
 */

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type ClientType = "web" | "mobile";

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

/* -------------------------------------------------------------------------- */
/* Phase 1: Identity, Authentication, Profile & Settings                      */
/* -------------------------------------------------------------------------- */

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  is_active: boolean;
  email_verified: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  theme_mode: ThemeMode;
  timezone: string;
  locale: string;
  week_starts_on: number;
  email_notifications_enabled: boolean;
  push_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionInfo {
  id: string;
  client_type: ClientType;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
  is_current: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refresh_token?: string | null;
}

export interface LogoutRequest {
  refresh_token?: string | null;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  refresh_token?: string | null;
  session_id: string;
  user: UserProfile;
  settings: UserSettings;
}

export interface CurrentAuthResponse {
  user: UserProfile;
  settings: UserSettings;
  session: SessionInfo;
}

export interface UserWithSettingsResponse {
  user: UserProfile;
  settings: UserSettings;
}

export interface SessionListResponse {
  sessions: SessionInfo[];
}

export interface UpdateProfileRequest {
  full_name?: string;
  avatar_url?: string | null;
}

export interface UpdateUserSettingsRequest {
  theme_mode?: ThemeMode;
  timezone?: string;
  locale?: string;
  week_starts_on?: number;
  email_notifications_enabled?: boolean;
  push_notifications_enabled?: boolean;
}

export interface MessageResponse {
  message: string;
}
