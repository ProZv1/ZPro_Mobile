import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import * as Haptics from 'expo-haptics';
import type { AccentColorKey, AccentToken, ThemeMode, ThemePalette } from '../types/theme';
import { THEME_PALETTES } from './palettes';

const THEME_STORAGE_KEY = 'zpro_mobile_theme_v1';

interface ThemeContextValue {
  mode: ThemeMode;
  palette: ThemePalette;
  isHydrated: boolean;
  setTheme: (next: ThemeMode) => void;
  cycleTheme: () => void;
  getAccent: (key: AccentColorKey) => AccentToken;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_ORDER: ThemeMode[] = ['dark', 'bw-dark', 'light'];

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default to pure AMOLED B&W Dark or Dark; matches ZPro Desktop default ('dark') while supporting instant B&W toggle
  const [mode, setMode] = useState<ThemeMode>('dark');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (saved === 'dark' || saved === 'bw-dark' || saved === 'light') {
          setMode(saved);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const palette = THEME_PALETTES[mode];

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.canvas).catch(() => {});
  }, [palette.canvas]);

  const setTheme = useCallback((next: ThemeMode) => {
    setMode(next);
    Haptics.selectionAsync().catch(() => {});
    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);

  const cycleTheme = useCallback(() => {
    setMode((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
      return next;
    });
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const getAccent = useCallback(
    (key: AccentColorKey): AccentToken => {
      return palette.accents[key] ?? palette.accents.teal;
    },
    [palette]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, palette, isHydrated, setTheme, cycleTheme, getAccent }),
    [mode, palette, isHydrated, setTheme, cycleTheme, getAccent]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
