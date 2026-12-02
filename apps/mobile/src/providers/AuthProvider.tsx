import type {
  AuthTokenResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UpdateUserSettingsRequest,
  UserProfile,
  UserSettings,
} from "@lifeos/types";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiClient } from "@/services/api";
import { mobileAuthTokens, registerMobileRefreshHandler } from "@/services/authStorage";
import { useTheme } from "@/theme/ThemeProvider";

export type MobileAuthStatus = "loading" | "authenticated" | "unauthenticated";

interface MobileAuthContextValue {
  status: MobileAuthStatus;
  user: UserProfile | null;
  settings: UserSettings | null;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<AuthTokenResponse>;
  register: (payload: RegisterRequest) => Promise<AuthTokenResponse>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<UserProfile>;
  updateSettings: (payload: UpdateUserSettingsRequest) => Promise<UserSettings>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const { setMode } = useTheme();

  const [status, setStatus] = useState<MobileAuthStatus>("loading");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);

  const applySession = useCallback(
    async (payload: AuthTokenResponse) => {
      await mobileAuthTokens.setTokens({
        accessToken: payload.access_token,
        refreshToken: payload.refresh_token,
      });
      setUser(payload.user);
      setSettings(payload.settings);
      setStatus("authenticated");
      setMode(payload.settings.theme_mode);
    },
    [setMode],
  );

  const clearSession = useCallback(async () => {
    await mobileAuthTokens.clearTokens();
    setUser(null);
    setSettings(null);
    setStatus("unauthenticated");
    queryClient.clear();
  }, [queryClient]);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    const storedRefresh = await mobileAuthTokens.getRefreshToken();
    if (!storedRefresh) {
      await clearSession();
      return null;
    }

    try {
      const refreshed = await apiClient.refresh({ refresh_token: storedRefresh });
      await applySession(refreshed);
      return refreshed.access_token;
    } catch {
      await clearSession();
      return null;
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    registerMobileRefreshHandler(refreshAccessToken);
    return () => registerMobileRefreshHandler(null);
  }, [refreshAccessToken]);

  // Restore persisted SecureStore session on app launch
  useEffect(() => {
    let mounted = true;

    const restore = async () => {
      const [access, refresh] = await Promise.all([
        mobileAuthTokens.getAccessToken(),
        mobileAuthTokens.getRefreshToken(),
      ]);

      if (!access && !refresh) {
        if (mounted) {
          setStatus("unauthenticated");
        }
        return;
      }

      if (access) {
        try {
          const me = await apiClient.getMe();
          if (mounted) {
            setUser(me.user);
            setSettings(me.settings);
            setStatus("authenticated");
            setMode(me.settings.theme_mode);
          }
          return;
        } catch {
          // Fall through to refresh token rotation if access token expired
        }
      }

      if (refresh) {
        const refreshedToken = await refreshAccessToken();
        if (!refreshedToken && mounted) {
          setStatus("unauthenticated");
        }
      } else if (mounted) {
        await clearSession();
      }
    };

    void restore();
    return () => {
      mounted = false;
    };
  }, [clearSession, refreshAccessToken, setMode]);

  const login = useCallback(
    async (payload: LoginRequest): Promise<AuthTokenResponse> => {
      const response = await apiClient.login(payload);
      await applySession(response);
      return response;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterRequest): Promise<AuthTokenResponse> => {
      const response = await apiClient.register(payload);
      await applySession(response);
      return response;
    },
    [applySession],
  );

  const logout = useCallback(async (): Promise<void> => {
    const refreshToken = await mobileAuthTokens.getRefreshToken();
    try {
      await apiClient.logout(refreshToken ? { refresh_token: refreshToken } : undefined);
    } finally {
      await clearSession();
    }
  }, [clearSession]);

  const logoutAll = useCallback(async (): Promise<void> => {
    try {
      await apiClient.logoutAll();
    } finally {
      await clearSession();
    }
  }, [clearSession]);

  const updateProfile = useCallback(
    async (payload: UpdateProfileRequest): Promise<UserProfile> => {
      const updated = await apiClient.updateUserProfile(payload);
      setUser(updated);
      return updated;
    },
    [],
  );

  const updateSettings = useCallback(
    async (payload: UpdateUserSettingsRequest): Promise<UserSettings> => {
      const updated = await apiClient.updateUserSettings(payload);
      setSettings(updated);
      setMode(updated.theme_mode);
      return updated;
    },
    [setMode],
  );

  const value = useMemo<MobileAuthContextValue>(
    () => ({
      status,
      user,
      settings,
      isAuthenticated: status === "authenticated" && user !== null,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      updateSettings,
    }),
    [
      status,
      user,
      settings,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      updateSettings,
    ],
  );

  return <MobileAuthContext.Provider value={value}>{children}</MobileAuthContext.Provider>;
}

export function useAuth(): MobileAuthContextValue {
  const context = useContext(MobileAuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function useOptionalAuth(): MobileAuthContextValue | null {
  return useContext(MobileAuthContext);
}
