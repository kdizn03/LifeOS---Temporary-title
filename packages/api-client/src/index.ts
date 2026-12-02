import {
  apiErrorEnvelopeSchema,
  authTokenResponseSchema,
  currentAuthResponseSchema,
  databaseHealthResponseSchema,
  healthResponseSchema,
  messageResponseSchema,
  readinessResponseSchema,
  sessionListResponseSchema,
  userProfileSchema,
  userSettingsSchema,
  userWithSettingsResponseSchema,
} from "@lifeos/schemas";
import { API_V1_PATH, stripTrailingSlash } from "@lifeos/shared";
import type {
  ApiErrorDetail,
  AuthTokenResponse,
  ClientType,
  CurrentAuthResponse,
  DatabaseHealthResponse,
  HealthResponse,
  LoginRequest,
  LogoutRequest,
  MessageResponse,
  ReadinessResponse,
  RefreshRequest,
  RegisterRequest,
  SessionListResponse,
  UpdateProfileRequest,
  UpdateUserSettingsRequest,
  UserProfile,
  UserSettings,
  UserWithSettingsResponse,
} from "@lifeos/types";
import type { z } from "zod";

export interface ApiClientConfig {
  baseUrl: string;
  timeoutMs?: number;
  clientType?: ClientType;
  credentials?: RequestCredentials;
  getAccessToken?: () => Promise<string | null> | string | null;
  getCsrfToken?: () => string | null;
  /**
   * Optional single-flight refresh handler invoked automatically when a protected request
   * receives 401 Unauthorized. Returns a newly issued access token or null if session expired.
   */
  onUnauthorizedRefresh?: () => Promise<string | null>;
  defaultHeaders?: Record<string, string>;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId?: string | null;
  public readonly details?: ApiErrorDetail[];

  constructor(params: {
    message: string;
    status: number;
    code: string;
    requestId?: string | null;
    details?: ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
    this.details = params.details;
  }
}

interface InternalRequestOptions<T> extends RequestInit {
  schema?: z.ZodType<T>;
  skipAuthRefresh?: boolean;
  includeCsrf?: boolean;
}

export class LifeOSApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly clientType: ClientType;
  private readonly credentials?: RequestCredentials;
  private readonly getAccessToken?: ApiClientConfig["getAccessToken"];
  private readonly getCsrfToken?: ApiClientConfig["getCsrfToken"];
  private readonly onUnauthorizedRefresh?: ApiClientConfig["onUnauthorizedRefresh"];
  private readonly defaultHeaders: Record<string, string>;
  private activeRefreshPromise: Promise<string | null> | null = null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = stripTrailingSlash(config.baseUrl);
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.clientType = config.clientType ?? "web";
    this.credentials = config.credentials;
    this.getAccessToken = config.getAccessToken;
    this.getCsrfToken = config.getCsrfToken;
    this.onUnauthorizedRefresh = config.onUnauthorizedRefresh;
    this.defaultHeaders = config.defaultHeaders ?? {};
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  private async runSingleFlightRefresh(): Promise<string | null> {
    if (!this.onUnauthorizedRefresh) {
      return null;
    }
    if (!this.activeRefreshPromise) {
      this.activeRefreshPromise = this.onUnauthorizedRefresh().finally(() => {
        this.activeRefreshPromise = null;
      });
    }
    return this.activeRefreshPromise;
  }

  public async request<T>(path: string, options: InternalRequestOptions<T> = {}): Promise<T> {
    return this.executeRequest(path, options, false);
  }

  private async executeRequest<T>(
    path: string,
    options: InternalRequestOptions<T>,
    isRetry: boolean,
  ): Promise<T> {
    const {
      schema,
      headers: customHeaders,
      skipAuthRefresh = false,
      includeCsrf = false,
      ...init
    } = options;

    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${this.baseUrl}${API_V1_PATH}${normalizedPath}`;

    const headers = new Headers({
      Accept: "application/json",
      "X-Client-Type": this.clientType,
      ...this.defaultHeaders,
    });

    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    if (customHeaders) {
      new Headers(customHeaders).forEach((value, key) => {
        headers.set(key, value);
      });
    }

    if (this.getAccessToken && !headers.has("Authorization")) {
      const token = await this.getAccessToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    const method = (init.method ?? "GET").toUpperCase();
    const isStateChanging = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
    if ((includeCsrf || isStateChanging) && this.getCsrfToken && !headers.has("X-CSRF-Token")) {
      const csrf = this.getCsrfToken();
      if (csrf) {
        headers.set("X-CSRF-Token", csrf);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        credentials: init.credentials ?? this.credentials,
        headers,
        signal: init.signal ?? controller.signal,
      });

      if (response.status === 401 && !isRetry && !skipAuthRefresh && this.onUnauthorizedRefresh) {
        const refreshedToken = await this.runSingleFlightRefresh();
        if (refreshedToken) {
          const retryHeaders = new Headers(customHeaders);
          retryHeaders.set("Authorization", `Bearer ${refreshedToken}`);
          return this.executeRequest(path, { ...options, headers: retryHeaders }, true);
        }
      }

      const contentType = response.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json");
      const payload: unknown = isJson ? await response.json() : await response.text();

      if (!response.ok) {
        const parsedError = apiErrorEnvelopeSchema.safeParse(payload);
        if (parsedError.success) {
          throw new ApiClientError({
            status: response.status,
            code: parsedError.data.error.code,
            message: parsedError.data.error.message,
            requestId: parsedError.data.error.request_id,
            details: parsedError.data.error.details,
          });
        }

        throw new ApiClientError({
          status: response.status,
          code: "HTTP_ERROR",
          message: `Request failed with status ${response.status}`,
        });
      }

      if (schema) {
        return schema.parse(payload);
      }

      return payload as T;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }

      if (error instanceof Error && error.name === "AbortError") {
        throw new ApiClientError({
          status: 408,
          code: "REQUEST_TIMEOUT",
          message: `Request timed out after ${this.timeoutMs}ms`,
        });
      }

      throw new ApiClientError({
        status: 0,
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Unable to reach LifeOS API",
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /* ------------------------------ Health -------------------------------- */

  public getHealth(): Promise<HealthResponse> {
    return this.request("/health", {
      method: "GET",
      schema: healthResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    return this.request("/health/db", {
      method: "GET",
      schema: databaseHealthResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public getReadiness(): Promise<ReadinessResponse> {
    return this.request("/health/ready", {
      method: "GET",
      schema: readinessResponseSchema,
      skipAuthRefresh: true,
    });
  }

  /* --------------------------- Authentication --------------------------- */

  public register(payload: RegisterRequest): Promise<AuthTokenResponse> {
    return this.request("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: authTokenResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public login(payload: LoginRequest): Promise<AuthTokenResponse> {
    return this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: authTokenResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public refresh(payload?: RefreshRequest): Promise<AuthTokenResponse> {
    return this.request("/auth/refresh", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
      schema: authTokenResponseSchema,
      skipAuthRefresh: true,
      includeCsrf: true,
    });
  }

  public logout(payload?: LogoutRequest): Promise<MessageResponse> {
    return this.request("/auth/logout", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
      schema: messageResponseSchema,
      skipAuthRefresh: true,
      includeCsrf: true,
    });
  }

  public logoutAll(): Promise<MessageResponse> {
    return this.request("/auth/logout-all", {
      method: "POST",
      schema: messageResponseSchema,
      includeCsrf: true,
    });
  }

  public getMe(): Promise<CurrentAuthResponse> {
    return this.request("/auth/me", {
      method: "GET",
      schema: currentAuthResponseSchema,
    });
  }

  public listSessions(): Promise<SessionListResponse> {
    return this.request("/auth/sessions", {
      method: "GET",
      schema: sessionListResponseSchema,
    });
  }

  public revokeSession(sessionId: string): Promise<MessageResponse> {
    return this.request(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  /* ------------------------- Profile & Settings ------------------------- */

  public getUserProfile(): Promise<UserWithSettingsResponse> {
    return this.request("/users/me", {
      method: "GET",
      schema: userWithSettingsResponseSchema,
    });
  }

  public updateUserProfile(payload: UpdateProfileRequest): Promise<UserProfile> {
    return this.request("/users/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: userProfileSchema,
    });
  }

  public getUserSettings(): Promise<UserSettings> {
    return this.request("/users/me/settings", {
      method: "GET",
      schema: userSettingsSchema,
    });
  }

  public updateUserSettings(payload: UpdateUserSettingsRequest): Promise<UserSettings> {
    return this.request("/users/me/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: userSettingsSchema,
    });
  }
}

export function createApiClient(config: ApiClientConfig): LifeOSApiClient {
  return new LifeOSApiClient(config);
}
