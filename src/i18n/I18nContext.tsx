import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import type { AppLanguage } from '../types/theme';
import { TRANSLATIONS, type TranslationSet } from './translations';

const LANG_STORAGE_KEY = 'zpro_mobile_lang_v1';

interface I18nContextValue {
  language: AppLanguage;
  isRTL: boolean;
  direction: 'rtl' | 'ltr';
  rowDirection: 'row-reverse' | 'row';
  textAlign: 'right' | 'left';
  t: TranslationSet;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>('en');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(LANG_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (saved === 'en' || saved === 'ar') {
          setLanguageState(saved);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    Haptics.selectionAsync().catch(() => {});
    AsyncStorage.setItem(LANG_STORAGE_KEY, lang).catch(() => {});
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: AppLanguage = prev === 'en' ? 'ar' : 'en';
      AsyncStorage.setItem(LANG_STORAGE_KEY, next).catch(() => {});
      return next;
    });
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const isRTL = language === 'ar';

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      isRTL,
      direction: isRTL ? 'rtl' : 'ltr',
      rowDirection: isRTL ? 'row-reverse' : 'row',
      textAlign: isRTL ? 'right' : 'left',
      t: TRANSLATIONS[language],
      setLanguage,
      toggleLanguage,
    }),
    [language, isRTL, setLanguage, toggleLanguage]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
