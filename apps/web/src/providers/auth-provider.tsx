"use client";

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
import { apiClient } from "@/lib/api-client";
import {
  readCsrfCookie,
  registerWebRefreshHandler,
  setInMemoryAccessToken,
} from "@/lib/auth-store";
import { useTheme } from "@/providers/theme-provider";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: UserProfile | null;
  settings: UserSettings | null;
  sessionId: string | null;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<AuthTokenResponse>;
  register: (payload: RegisterRequest) => Promise<AuthTokenResponse>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<UserProfile>;
  updateSettings: (payload: UpdateUserSettingsRequest) => Promise<UserSettings>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const { setMode } = useTheme();

  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const applyAuthenticatedState = useCallback(
    (payload: AuthTokenResponse) => {
      setInMemoryAccessToken(payload.access_token);
      setUser(payload.user);
      setSettings(payload.settings);
      setSessionId(payload.session_id);
      setStatus("authenticated");
      setMode(payload.settings.theme_mode);
    },
    [setMode],
  );

  const clearAuthenticatedState = useCallback(() => {
    setInMemoryAccessToken(null);
    setUser(null);
    setSettings(null);
    setSessionId(null);
    setStatus("unauthenticated");
    queryClient.clear();
  }, [queryClient]);

  const performSilentRefresh = useCallback(async (): Promise<string | null> => {
    if (!readCsrfCookie()) {
      return null;
    }
    try {
      const refreshed = await apiClient.refresh();
      applyAuthenticatedState(refreshed);
      return refreshed.access_token;
    } catch {
      clearAuthenticatedState();
      return null;
    }
  }, [applyAuthenticatedState, clearAuthenticatedState]);

  useEffect(() => {
    registerWebRefreshHandler(performSilentRefresh);
    return () => registerWebRefreshHandler(null);
  }, [performSilentRefresh]);

  // Bootstrap session from HttpOnly refresh cookie if CSRF cookie indicates an active web session
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (!readCsrfCookie()) {
        if (active) {
          setStatus("unauthenticated");
        }
        return;
      }
      try {
        const refreshed = await apiClient.refresh();
        if (active) {
          applyAuthenticatedState(refreshed);
        }
      } catch {
        if (active) {
          clearAuthenticatedState();
        }
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [applyAuthenticatedState, clearAuthenticatedState]);

  const login = useCallback(
    async (payload: LoginRequest): Promise<AuthTokenResponse> => {
      const response = await apiClient.login(payload);
      applyAuthenticatedState(response);
      return response;
    },
    [applyAuthenticatedState],
  );

  const register = useCallback(
    async (payload: RegisterRequest): Promise<AuthTokenResponse> => {
      const response = await apiClient.register(payload);
      applyAuthenticatedState(response);
      return response;
    },
    [applyAuthenticatedState],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiClient.logout();
    } finally {
      clearAuthenticatedState();
    }
  }, [clearAuthenticatedState]);

  const logoutAll = useCallback(async (): Promise<void> => {
    try {
      await apiClient.logoutAll();
    } finally {
      clearAuthenticatedState();
    }
  }, [clearAuthenticatedState]);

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

  const refreshProfile = useCallback(async (): Promise<void> => {
    const me = await apiClient.getMe();
    setUser(me.user);
    setSettings(me.settings);
    setSessionId(me.session.id);
    setMode(me.settings.theme_mode);
  }, [setMode]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      settings,
      sessionId,
      isAuthenticated: status === "authenticated" && user !== null,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      updateSettings,
      refreshProfile,
    }),
    [
      status,
      user,
      settings,
      sessionId,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      updateSettings,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
