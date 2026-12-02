import { createApiClient } from "@lifeos/api-client";
import { env } from "@/config/env";
import {
  getInMemoryAccessToken,
  invokeWebRefreshHandler,
  readCsrfCookie,
} from "@/lib/auth-store";

export const apiClient = createApiClient({
  baseUrl: env.NEXT_PUBLIC_API_BASE_URL,
  timeoutMs: 10_000,
  clientType: "web",
  credentials: "include",
  getAccessToken: () => getInMemoryAccessToken(),
  getCsrfToken: () => readCsrfCookie(),
  onUnauthorizedRefresh: () => invokeWebRefreshHandler(),
});
