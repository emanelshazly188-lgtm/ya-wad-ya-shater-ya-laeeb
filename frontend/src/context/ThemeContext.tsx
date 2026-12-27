import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import type { StudentProfile } from '../types';

interface ThemeContextValue {
  lang: 'ar' | 'en';
  setLang: (l: 'ar' | 'en') => void;
  colorMode: 'dark' | 'light';
  setColorMode: (m: 'dark' | 'light') => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  focusMode: boolean;
  setFocusMode: (v: boolean) => void;
  fontScale: number;
  setFontScale: (n: number) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [colorMode, setColorMode] = useState<'dark' | 'light'>('dark');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [fontScale, setFontScale] = useState(1);

  // Hydrate from persisted user profile
  useEffect(() => {
    if (user) {
      setLang(user.preferred_language === 'en' ? 'en' : 'ar');
      if (user.accessibility) {
        if (user.accessibility.colorMode) setColorMode(user.accessibility.colorMode);
        if (user.accessibility.reducedMotion !== undefined) setReducedMotion(user.accessibility.reducedMotion);
        if (user.accessibility.highContrast !== undefined) setHighContrast(user.accessibility.highContrast);
        if (user.accessibility.fontScale !== undefined) setFontScale(user.accessibility.fontScale);
      }
    }
  }, [user]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.setAttribute('data-color-mode', colorMode);
    html.setAttribute('data-reduced-motion', String(reducedMotion));
    html.setAttribute('data-high-contrast', String(highContrast));
    html.style.setProperty('--font-scale', String(fontScale));

    if (user?.role === 'student' && profile) {
      const sp = profile as StudentProfile;
      html.setAttribute('data-world', sp.learning_world || 'heroes');
      html.setAttribute('data-theme', sp.theme_id || 'anime');
    } else {
      html.setAttribute('data-world', 'heroes');
      html.setAttribute('data-theme', 'anime');
    }
  }, [lang, colorMode, reducedMotion, highContrast, fontScale, user, profile]);

  return (
    <ThemeContext.Provider
      value={{
        lang,
        setLang,
        colorMode,
        setColorMode,
        reducedMotion,
        setReducedMotion,
        highContrast,
        setHighContrast,
        focusMode,
        setFocusMode,
        fontScale,
        setFontScale,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
}
