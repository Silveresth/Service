import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEMES = {
  light: {
    id: 'light',
    label: 'Clair Épuré',
    icon: '☀️',
    bg: '#f8fafc',
    card: '#ffffff',
    cardHover: '#f1f5f9',
    surface: '#f1f5f9',
    border: '#e2e8f0',
    borderGreen: '#10b981',
    primary: '#0284c7',
    primaryHover: '#0369a1',
    primaryGlow: 'rgba(2,132,199,0.12)',
    textMain: '#0f172a',
    textMuted: '#475569',
    textSub: '#64748b',
    headerBg: '#ffffff',
    navBg: '#ffffff',
    sheetBg: '#ffffff',
    inputBg: '#f8fafc',
    inputBorder: '#cbd5e1',
    shadow: 'rgba(15,23,42,0.06)',
    statusBarStyle: 'dark',
  },
  dark: {
    id: 'dark',
    label: 'Sombre Ardoise',
    icon: '🌙',
    bg: '#0f172a',
    card: '#1e293b',
    cardHover: '#334155',
    surface: '#1e293b',
    border: '#334155',
    borderGreen: '#10b981',
    primary: '#0284c7',
    primaryHover: '#38bdf8',
    primaryGlow: 'rgba(2,132,199,0.2)',
    textMain: '#f8fafc',
    textMuted: '#94a3b8',
    textSub: '#64748b',
    headerBg: '#0f172a',
    navBg: '#0f172a',
    sheetBg: '#1e293b',
    inputBg: '#0b1120',
    inputBorder: '#334155',
    shadow: 'rgba(0,0,0,0.4)',
    statusBarStyle: 'light',
  },
  emerald: {
    id: 'emerald',
    label: 'Émeraude Pro',
    icon: '🌿',
    bg: '#041f17',
    card: '#0a3427',
    cardHover: '#104938',
    surface: '#0d3d2e',
    border: 'rgba(16,185,129,0.2)',
    borderGreen: '#10b981',
    primary: '#10b981',
    primaryHover: '#059669',
    primaryGlow: 'rgba(16,185,129,0.25)',
    textMain: '#f0fdf4',
    textMuted: '#86efac',
    textSub: '#4ade80',
    headerBg: '#041f17',
    navBg: '#041f17',
    sheetBg: '#072b20',
    inputBg: '#031711',
    inputBorder: '#104938',
    shadow: 'rgba(0,0,0,0.5)',
    statusBarStyle: 'light',
  },
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState('dark');

  useEffect(() => {
    AsyncStorage.getItem('sm_theme').then((saved) => {
      if (saved && THEMES[saved]) {
        setThemeId(saved);
      }
    }).catch(() => {});
  }, []);

  const setTheme = (id) => {
    if (THEMES[id]) {
      setThemeId(id);
      AsyncStorage.setItem('sm_theme', id).catch(() => {});
    }
  };

  const currentTheme = THEMES[themeId] || THEMES.dark;

  return (
    <ThemeContext.Provider value={{ themeId, theme: currentTheme, setTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
