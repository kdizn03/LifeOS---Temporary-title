import { createApiClient } from "@lifeos/api-client";
import { mobileEnv } from "@/config/env";
import { invokeMobileRefreshHandler, mobileAuthTokens } from "@/services/authStorage";

export const apiClient = createApiClient({
  baseUrl: mobileEnv.EXPO_PUBLIC_API_BASE_URL,
  timeoutMs: 10_000,
  clientType: "mobile",
  getAccessToken: () => mobileAuthTokens.getAccessToken(),
  onUnauthorizedRefresh: () => invokeMobileRefreshHandler(),
});
