/**
 * Burgundy Luxe — Official LifeOS Visual Identity
 * Single source of truth for palette, semantic colors, typography, spacing, radii, and elevation.
 */

export const burgundyLuxePalette = {
  ivoryLinen: "#F6F1EA",
  pureWhite: "#FFFFFF",
  primaryBurgundy: "#632D40",
  deepWine: "#492634",
  champagne: "#D5B995",
  softTaupe: "#DED3CC",
  espressoText: "#342D30",
  warmSlateText: "#756C68",
  mutedSage: "#9BAA98",

  // Dark mode surfaces & ink (never pure black)
  obsidianPlum: "#211A1E",
  midnightWine: "#291D23",
  plumSurface: "#30232A",
  elevatedPlum: "#3B2932",
  roseAshText: "#B7A7A9",
  plumBorder: "#49343E",

  // Semantic feedback tones harmonized with Burgundy Luxe
  statusSuccessLight: "#4F6B50",
  statusSuccessDark: "#9BAA98",
  statusWarningLight: "#9A6B2F",
  statusWarningDark: "#D5B995",
  statusDangerLight: "#9E3342",
  statusDangerDark: "#D97583",
} as const;

export interface SemanticThemeColors {
  background: string;
  sidebar: string;
  sidebarForeground: string;
  sidebarMuted: string;
  sidebarActiveSurface: string;
  sidebarBorder: string;
  card: string;
  elevated: string;
  primary: string;
  primaryHover: string;
  primaryForeground: string;
  deepWine: string;
  champagne: string;
  softTaupe: string;
  textPrimary: string;
  textSecondary: string;
  mutedSage: string;
  border: string;
  inputBackground: string;
  focusRing: string;
  statusSuccess: string;
  statusWarning: string;
  statusDanger: string;
}

export const lightThemeColors: SemanticThemeColors = {
  background: burgundyLuxePalette.ivoryLinen, // #F6F1EA
  sidebar: burgundyLuxePalette.primaryBurgundy, // #632D40
  sidebarForeground: burgundyLuxePalette.ivoryLinen, // #F6F1EA
  sidebarMuted: burgundyLuxePalette.champagne, // #D5B995
  sidebarActiveSurface: burgundyLuxePalette.deepWine, // #492634
  sidebarBorder: burgundyLuxePalette.deepWine, // #492634
  card: burgundyLuxePalette.pureWhite, // #FFFFFF
  elevated: burgundyLuxePalette.pureWhite, // #FFFFFF
  primary: burgundyLuxePalette.primaryBurgundy, // #632D40
  primaryHover: burgundyLuxePalette.deepWine, // #492634
  primaryForeground: burgundyLuxePalette.ivoryLinen, // #F6F1EA
  deepWine: burgundyLuxePalette.deepWine, // #492634
  champagne: burgundyLuxePalette.champagne, // #D5B995
  softTaupe: burgundyLuxePalette.softTaupe, // #DED3CC
  textPrimary: burgundyLuxePalette.espressoText, // #342D30
  textSecondary: burgundyLuxePalette.warmSlateText, // #756C68
  mutedSage: burgundyLuxePalette.mutedSage, // #9BAA98
  border: burgundyLuxePalette.softTaupe, // #DED3CC
  inputBackground: burgundyLuxePalette.pureWhite, // #FFFFFF
  focusRing: burgundyLuxePalette.primaryBurgundy, // #632D40
  statusSuccess: burgundyLuxePalette.statusSuccessLight,
  statusWarning: burgundyLuxePalette.statusWarningLight,
  statusDanger: burgundyLuxePalette.statusDangerLight,
};

export const darkThemeColors: SemanticThemeColors = {
  background: burgundyLuxePalette.obsidianPlum, // #211A1E
  sidebar: burgundyLuxePalette.midnightWine, // #291D23
  sidebarForeground: burgundyLuxePalette.ivoryLinen, // #F6F1EA
  sidebarMuted: burgundyLuxePalette.roseAshText, // #B7A7A9
  sidebarActiveSurface: burgundyLuxePalette.elevatedPlum, // #3B2932
  sidebarBorder: burgundyLuxePalette.plumBorder, // #49343E
  card: burgundyLuxePalette.plumSurface, // #30232A
  elevated: burgundyLuxePalette.elevatedPlum, // #3B2932
  primary: burgundyLuxePalette.primaryBurgundy, // #632D40
  primaryHover: burgundyLuxePalette.deepWine, // #492634
  primaryForeground: burgundyLuxePalette.ivoryLinen, // #F6F1EA
  deepWine: burgundyLuxePalette.deepWine, // #492634
  champagne: burgundyLuxePalette.champagne, // #D5B995
  softTaupe: burgundyLuxePalette.plumBorder, // #49343E
  textPrimary: burgundyLuxePalette.ivoryLinen, // #F6F1EA
  textSecondary: burgundyLuxePalette.roseAshText, // #B7A7A9
  mutedSage: burgundyLuxePalette.mutedSage, // #9BAA98
  border: burgundyLuxePalette.plumBorder, // #49343E
  inputBackground: burgundyLuxePalette.elevatedPlum, // #3B2932
  focusRing: burgundyLuxePalette.champagne, // #D5B995
  statusSuccess: burgundyLuxePalette.statusSuccessDark,
  statusWarning: burgundyLuxePalette.statusWarningDark,
  statusDanger: burgundyLuxePalette.statusDangerDark,
};

export const typography = {
  fontFamily: {
    webSans: "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    webMono: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace",
  },
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    "2xl": 24,
    "3xl": 30,
  },
  lineHeight: {
    xs: 16,
    sm: 20,
    base: 24,
    lg: 28,
    xl: 28,
    "2xl": 32,
    "3xl": 38,
  },
  fontWeight: {
    regular: "400" as const,
    medium: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
  },
} as const;

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/**
 * Restrained radii — avoids overly rounded cards per Burgundy Luxe rules.
 */
export const radii = {
  none: 0,
  sm: 4,
  md: 6,
  lg: 8,
  xl: 10,
  full: 9999,
} as const;

/**
 * Restrained elevation shadows.
 */
export const shadows = {
  light: {
    subtle: "0 1px 2px 0 rgba(52, 45, 48, 0.05)",
    card: "0 2px 8px -2px rgba(52, 45, 48, 0.07), 0 1px 2px -1px rgba(52, 45, 48, 0.04)",
  },
  dark: {
    subtle: "0 1px 2px 0 rgba(0, 0, 0, 0.25)",
    card: "0 2px 10px -2px rgba(0, 0, 0, 0.35), 0 1px 2px -1px rgba(0, 0, 0, 0.2)",
  },
} as const;

export const themes = {
  light: {
    name: "light" as const,
    colors: lightThemeColors,
    shadows: shadows.light,
  },
  dark: {
    name: "dark" as const,
    colors: darkThemeColors,
    shadows: shadows.dark,
  },
} as const;

export type ThemeName = keyof typeof themes;
export type DesignTheme = (typeof themes)[ThemeName];
