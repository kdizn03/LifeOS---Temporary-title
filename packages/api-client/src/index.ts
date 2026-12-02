import {
  apiErrorEnvelopeSchema,
  databaseHealthResponseSchema,
  healthResponseSchema,
  readinessResponseSchema,
} from "@lifeos/schemas";
import { API_V1_PATH, stripTrailingSlash } from "@lifeos/shared";
import type {
  ApiErrorDetail,
  DatabaseHealthResponse,
  HealthResponse,
  ReadinessResponse,
} from "@lifeos/types";
import type { z } from "zod";

export interface ApiClientConfig {
  baseUrl: string;
  timeoutMs?: number;
  /**
   * Reserved for Phase 1 authentication. Supplies a bearer token per request when configured.
   */
  getAccessToken?: () => Promise<string | null> | string | null;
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

export class LifeOSApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly getAccessToken?: ApiClientConfig["getAccessToken"];
  private readonly defaultHeaders: Record<string, string>;

  constructor(config: ApiClientConfig) {
    this.baseUrl = stripTrailingSlash(config.baseUrl);
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.getAccessToken = config.getAccessToken;
    this.defaultHeaders = config.defaultHeaders ?? {};
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public async request<T>(
    path: string,
    options: RequestInit & { schema?: z.ZodType<T> } = {},
  ): Promise<T> {
    const { schema, headers: customHeaders, ...init } = options;
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${this.baseUrl}${API_V1_PATH}${normalizedPath}`;

    const headers = new Headers({
      Accept: "application/json",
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

    if (this.getAccessToken) {
      const token = await this.getAccessToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: init.signal ?? controller.signal,
      });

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

  public getHealth(): Promise<HealthResponse> {
    return this.request("/health", {
      method: "GET",
      schema: healthResponseSchema,
    });
  }

  public getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    return this.request("/health/db", {
      method: "GET",
      schema: databaseHealthResponseSchema,
    });
  }

  public getReadiness(): Promise<ReadinessResponse> {
    return this.request("/health/ready", {
      method: "GET",
      schema: readinessResponseSchema,
    });
  }
}

export function createApiClient(config: ApiClientConfig): LifeOSApiClient {
  return new LifeOSApiClient(config);
}
