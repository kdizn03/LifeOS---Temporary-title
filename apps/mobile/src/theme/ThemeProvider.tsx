import { themeModeSchema } from "@lifeos/schemas";
import { THEME_STORAGE_KEY } from "@lifeos/shared";
import type { ResolvedTheme, ThemeMode } from "@lifeos/types";
import {
  radii,
  spacing,
  themes,
  typography,
  type SemanticThemeColors,
} from "@lifeos/ui-tokens";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import { secureStorage } from "@/services/storage";

interface MobileThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  colors: SemanticThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  setMode: (nextMode: ThemeMode) => void;
}

const MobileThemeContext = createContext<MobileThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  defaultMode?: ThemeMode;
}

/**
 * Burgundy Luxe Mobile Theme Provider.
 * Defaults to light mode and persists user preference via Expo SecureStore.
 */
export function ThemeProvider({ children, defaultMode = "light" }: ThemeProviderProps) {
  const systemColorScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(defaultMode);

  useEffect(() => {
    let mounted = true;
    void secureStorage.getItem(THEME_STORAGE_KEY).then((stored) => {
      if (!mounted || !stored) return;
      const parsed = themeModeSchema.safeParse(stored);
      if (parsed.success) {
        setModeState(parsed.data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const resolvedTheme: ResolvedTheme =
    mode === "system" ? (systemColorScheme === "dark" ? "dark" : "light") : mode;

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    void secureStorage.setItem(THEME_STORAGE_KEY, nextMode);
  }, []);

  const value = useMemo<MobileThemeContextValue>(
    () => ({
      mode,
      resolvedTheme,
      colors: themes[resolvedTheme].colors,
      spacing,
      radii,
      typography,
      setMode,
    }),
    [mode, resolvedTheme, setMode],
  );

  return <MobileThemeContext.Provider value={value}>{children}</MobileThemeContext.Provider>;
}

export function useTheme(): MobileThemeContextValue {
  const context = useContext(MobileThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
