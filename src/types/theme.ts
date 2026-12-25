export type ThemeMode = 'dark' | 'bw-dark' | 'light';

export type NavTab = 'planner' | 'today' | 'habits' | 'nutrition' | 'analytics';

export type AppLanguage = 'en' | 'ar';

export type SyncConnectionState = 'offline' | 'searching' | 'connected' | 'syncing';

export type AccentColorKey =
  | 'coral'
  | 'teal'
  | 'amber'
  | 'sky'
  | 'violet'
  | 'emerald'
  | 'pink'
  | 'orange'
  | 'slate';

export interface AccentToken {
  label: string;
  solid: string;
  softBg: string;
  border: string;
  text: string;
}

export interface ThemePalette {
  mode: ThemeMode;
  isDark: boolean;
  isBw: boolean;

  // Surfaces
  canvas: string;
  surface: string;
  card: string;
  elevated: string;
  dockBg: string;
  overlay: string;

  // Borders
  border: string;
  borderStrong: string;

  // Typography
  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  // Interactive / Primary CTA
  primaryBg: string;
  primaryText: string;
  primarySoftBg: string;
  primaryBorder: string;
  activeTabBg: string;
  activeTabIcon: string;
  inactiveTabIcon: string;

  // Status & Macro Rings (strictly grayscale in bw-dark)
  caloriesRing: string;
  proteinRing: string;
  carbsRing: string;
  fatRing: string;
  ringTrack: string;
  success: string;
  warning: string;
  danger: string;

  // Subject / Event accent tokens
  accents: Record<AccentColorKey, AccentToken>;
}
