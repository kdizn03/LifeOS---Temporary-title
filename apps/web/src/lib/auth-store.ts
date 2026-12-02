import { CSRF_COOKIE_NAME } from "@lifeos/shared";

/**
 * In-memory access token storage for Web.
 * Access tokens are NEVER written to localStorage or sessionStorage.
 * Refresh tokens live exclusively in backend-managed HttpOnly cookies.
 */
let inMemoryAccessToken: string | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setInMemoryAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function registerWebRefreshHandler(handler: (() => Promise<string | null>) | null): void {
  refreshHandler = handler;
}

export async function invokeWebRefreshHandler(): Promise<string | null> {
  if (!refreshHandler) {
    return null;
  }
  return refreshHandler();
}

export function readCsrfCookie(): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const cookies = document.cookie ? document.cookie.split(";") : [];
  for (const rawCookie of cookies) {
    const [rawName, ...rest] = rawCookie.trim().split("=");
    if (rawName === CSRF_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}
