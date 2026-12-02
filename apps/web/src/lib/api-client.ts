import { createApiClient } from "@lifeos/api-client";
import { env } from "@/config/env";

export const apiClient = createApiClient({
  baseUrl: env.NEXT_PUBLIC_API_BASE_URL,
  timeoutMs: 8_000,
});
