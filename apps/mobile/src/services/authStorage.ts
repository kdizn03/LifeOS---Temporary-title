import { ACCESS_TOKEN_STORAGE_KEY, REFRESH_TOKEN_STORAGE_KEY } from "@lifeos/shared";
import { secureStorage } from "@/services/storage";

let cachedAccessToken: string | null = null;
let mobileRefreshHandler: (() => Promise<string | null>) | null = null;

export function registerMobileRefreshHandler(
  handler: (() => Promise<string | null>) | null,
): void {
  mobileRefreshHandler = handler;
}

export async function invokeMobileRefreshHandler(): Promise<string | null> {
  if (!mobileRefreshHandler) {
    return null;
  }
  return mobileRefreshHandler();
}

export const mobileAuthTokens = {
  async getAccessToken(): Promise<string | null> {
    if (cachedAccessToken) {
      return cachedAccessToken;
    }
    cachedAccessToken = await secureStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
    return cachedAccessToken;
  },

  async getRefreshToken(): Promise<string | null> {
    return secureStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  },

  async setTokens(params: { accessToken: string; refreshToken?: string | null }): Promise<void> {
    cachedAccessToken = params.accessToken;
    await secureStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, params.accessToken);
    if (params.refreshToken) {
      await secureStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, params.refreshToken);
    }
  },

  async clearTokens(): Promise<void> {
    cachedAccessToken = null;
    await Promise.all([
      secureStorage.deleteItem(ACCESS_TOKEN_STORAGE_KEY),
      secureStorage.deleteItem(REFRESH_TOKEN_STORAGE_KEY),
    ]);
  },
};
