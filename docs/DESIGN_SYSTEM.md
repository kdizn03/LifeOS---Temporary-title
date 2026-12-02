# Burgundy Luxe Design System — LifeOS

**Document Version:** 0.1.0 (Phase 0 Foundation)  
**Visual Identity:** Burgundy Luxe — Premium, sophisticated, warm, and minimal.  
**Single Source of Truth:** `packages/ui-tokens` (`@lifeos/ui-tokens`)

---

## 1. Design Principles

1. **Warmth with Restraint:** Warm ivory linen in light mode (`#F6F1EA`) and deep plum charcoal in dark mode (`#211A1E`)—**never pure `#000000` black**.
2. **Editorial Minimalism:** Avoid excessive gradients, glassmorphism, decorative clutter, and overly rounded cards.
3. **Restrained Geometry & Depth:** Moderate corner radii (`4px`–`10px`, default `8px` cards) and subtle, low-contrast shadows.
4. **Accessible Contrast:** Maintain WCAG AA readability across primary text, secondary metadata, interactive buttons, and sidebar navigation in both themes.
5. **Cross-Platform Parity:** Web (`apps/web`) and Mobile (`apps/mobile`) consume the exact same semantic color tokens from `@lifeos/ui-tokens`.
6. **Light Default, Full Dark Support:** Light mode is the default initial theme; users can switch between `Light`, `Dark`, and `System`, with preferences persisted locally in Phase 0 (`localStorage` on web, `expo-secure-store` on mobile) and synced to user profiles in Phase 1.

---

## 2. Color System

### 2.1 Light Theme *(Default)*

| Semantic Role | Token Name | Hex Value | Usage |
| --- | --- | --- | --- |
| Primary Background | `background` | `#F6F1EA` | Main workspace canvas |
| Sidebar / Navigation | `sidebar` | `#632D40` | Primary navigation rail / mobile header |
| Card Surface | `card` | `#FFFFFF` | Content cards and containers |
| Elevated Surface | `elevated` | `#FFFFFF` | Popovers, menus, elevated panels |
| Primary Burgundy | `primary` | `#632D40` | Primary CTA buttons, active focus states |
| Deep Wine | `deepWine` | `#492634` | Primary hover states, active sidebar items |
| Champagne | `champagne` | `#D5B995` | Refined warm highlights and accents |
| Soft Taupe | `softTaupe` | `#DED3CC` | Subtle dividers and secondary fills |
| Espresso Text | `textPrimary` | `#342D30` | Primary body copy and headings |
| Secondary Text | `textSecondary` | `#756C68` | Supporting labels, captions, metadata |
| Muted Sage | `mutedSage` | `#9BAA98` | Calm positive/online indicators |
| Borders | `border` | `#DED3CC` | Card outlines, input borders, hairlines |

### 2.2 Dark Theme

| Semantic Role | Token Name | Hex Value | Usage |
| --- | --- | --- | --- |
| Primary Background | `background` | `#211A1E` | Main dark canvas (warm plum-charcoal, never pure black) |
| Sidebar / Navigation | `sidebar` | `#291D23` | Dark navigation rail / mobile header |
| Card Surface | `card` | `#30232A` | Primary card containers |
| Elevated Surface | `elevated` | `#3B2932` | Modals, popovers, inputs, active rows |
| Primary Burgundy | `primary` | `#632D40` | Brand primary actions |
| Deep Wine | `deepWine` | `#492634` | Hover/pressed primary states |
| Champagne | `champagne` | `#D5B995` | Focus rings and warm brand accents |
| Primary Text | `textPrimary` | `#F6F1EA` | Primary readable text |
| Secondary Text | `textSecondary` | `#B7A7A9` | Supporting text and metadata |
| Muted Sage | `mutedSage` | `#9BAA98` | Calm positive/connected indicators |
| Borders | `border` | `#49343E` | Subtle plum hairline borders |

---

## 3. Typography

- **Web:** **Inter** (`@fontsource-variable/inter`) with clean sans-serif fallback stack.
- **Mobile:** Native platform system typography (SF Pro on iOS, Roboto on Android) paired with shared scale values from `@lifeos/ui-tokens`.

| Scale | Size | Line Height | Typical Use |
| --- | --- | --- | --- |
| `xs` | `12px` | `16px` | Badges, timestamps, helper copy |
| `sm` | `14px` | `20px` | Compact UI controls, secondary paragraphs |
| `base` | `16px` | `24px` | Standard body text, card titles |
| `lg` | `18px` | `28px` | Section headings |
| `2xl` | `24px` | `32px` | Mobile page headers |
| `3xl` | `30px` | `38px` | Web page headings |

---

## 4. Spacing, Radii & Elevation

- **Spacing Scale:** `4px` base unit (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`).
- **Border Radii:** `sm: 4px`, `md: 6px`, `lg: 8px` (default cards), `xl: 10px`. Avoid large pill-like cards.
- **Shadows:** Subtle warm charcoal shadows in light mode (`0 2px 8px -2px rgba(52, 45, 48, 0.07)`) and restrained depth in dark mode.

---

## 5. Implementation Mapping

- **Token Source:** `packages/ui-tokens/src/index.ts` (typed TS objects) and `packages/ui-tokens/src/tokens.css` (RGB CSS variables for Tailwind + shadcn/ui).
- **Web Integration:** `apps/web/src/app/globals.css` imports `@lifeos/ui-tokens/css`; `apps/web/tailwind.config.ts` binds Tailwind color tokens directly to those CSS variables; `apps/web/src/providers/theme-provider.tsx` toggles `.dark` on `<html>`.
- **Mobile Integration:** `apps/mobile/src/theme/ThemeProvider.tsx` reads `themes[resolvedTheme]` from `@lifeos/ui-tokens` and persists preference via `expo-secure-store`.
