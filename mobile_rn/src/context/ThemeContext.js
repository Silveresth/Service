import React, { createContext, useCallback, useContext, useMemo, useState, useEffect } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEMES = {
  midnight: {
    id: 'midnight',
    label: 'Bleu Nuit Pro',
    bg: '#0b1329',
    card: '#132040',
    cardHover: '#1c2e5c',
    surface: '#18274d',
    border: '#23386b',
    borderGreen: '#10b981',
    primary: '#10b981',
    primaryHover: '#059669',
    primaryGlow: 'rgba(16,185,129,0.15)',
    textMain: '#f8fafc',
    textMuted: '#94a3b8',
    textSub: '#64748b',
    headerBg: '#0b1329',
    navBg: '#0b1329',
    sheetBg: '#132040',
    inputBg: '#080d1d',
    inputBorder: '#23386b',
    shadow: 'rgba(0,0,0,0.5)',
    statusBarStyle: 'light',
  },
  dark: {
    id: 'dark',
    label: 'Sombre Ardoise',
    bg: '#0f172a',
    card: '#1e293b',
    cardHover: '#334155',
    surface: '#24334a',
    border: '#334155',
    borderGreen: '#10b981',
    primary: '#0284c7',
    primaryHover: '#38bdf8',
    primaryGlow: 'rgba(2,132,199,0.15)',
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
  oled: {
    id: 'oled',
    label: 'OLED Noir Pur',
    bg: '#000000',
    card: '#121212',
    cardHover: '#1e1e1e',
    surface: '#181818',
    border: '#262626',
    borderGreen: '#10b981',
    primary: '#10b981',
    primaryHover: '#059669',
    primaryGlow: 'rgba(16,185,129,0.15)',
    textMain: '#ffffff',
    textMuted: '#a3a3a3',
    textSub: '#737373',
    headerBg: '#000000',
    navBg: '#000000',
    sheetBg: '#121212',
    inputBg: '#0a0a0a',
    inputBorder: '#262626',
    shadow: 'rgba(0,0,0,0.8)',
    statusBarStyle: 'light',
  },
  nordic: {
    id: 'nordic',
    label: 'Titane & Graphite',
    bg: '#18181b',
    card: '#27272a',
    cardHover: '#3f3f46',
    surface: '#2d2d32',
    border: '#3f3f46',
    borderGreen: '#10b981',
    primary: '#38bdf8',
    primaryHover: '#0284c7',
    primaryGlow: 'rgba(56,189,248,0.15)',
    textMain: '#fafafa',
    textMuted: '#a1a1aa',
    textSub: '#71717a',
    headerBg: '#18181b',
    navBg: '#18181b',
    sheetBg: '#27272a',
    inputBg: '#121214',
    inputBorder: '#3f3f46',
    shadow: 'rgba(0,0,0,0.5)',
    statusBarStyle: 'light',
  },
  emerald: {
    id: 'emerald',
    label: 'Émeraude Pro',
    bg: '#041f17',
    card: '#0a3427',
    cardHover: '#104938',
    surface: '#0d3d2e',
    border: 'rgba(16,185,129,0.25)',
    borderGreen: '#10b981',
    primary: '#10b981',
    primaryHover: '#059669',
    primaryGlow: 'rgba(16,185,129,0.2)',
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
  light: {
    id: 'light',
    label: 'Clair Épuré',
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
  corporate: {
    id: 'corporate',
    label: 'Corporate Indigo',
    bg: '#f1f5f9',
    card: '#ffffff',
    cardHover: '#e2e8f0',
    surface: '#e2e8f0',
    border: '#cbd5e1',
    borderGreen: '#10b981',
    primary: '#1e40af',
    primaryHover: '#1d4ed8',
    primaryGlow: 'rgba(30,64,175,0.12)',
    textMain: '#0f172a',
    textMuted: '#334155',
    textSub: '#64748b',
    headerBg: '#ffffff',
    navBg: '#ffffff',
    sheetBg: '#ffffff',
    inputBg: '#ffffff',
    inputBorder: '#cbd5e1',
    shadow: 'rgba(15,23,42,0.08)',
    statusBarStyle: 'dark',
  },
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState('midnight');

  useEffect(() => {
    AsyncStorage.getItem('sm_theme').then((saved) => {
      if (saved && THEMES[saved]) {
        setThemeId(saved);
      }
    }).catch(() => {});
  }, []);

  // Changement animé : l'écran se voile de la couleur du nouveau thème, le thème change
  // sous ce voile, puis le voile s'efface (aucun « flash » de couleurs mélangées)
  const [voile, setVoile] = useState(null); // couleur du voile pendant la transition
  const [opacite] = useState(() => new Animated.Value(0));
  const setTheme = useCallback(
    (id) => {
      if (!THEMES[id] || id === themeId) return;
      AsyncStorage.setItem('sm_theme', id).catch(() => {});
      setVoile(THEMES[id].bg);
      opacite.setValue(0);
      Animated.timing(opacite, { toValue: 1, duration: 170, useNativeDriver: true }).start(() => {
        setThemeId(id);
        Animated.timing(opacite, { toValue: 0, duration: 320, delay: 40, useNativeDriver: true }).start(() => setVoile(null));
      });
    },
    [themeId, opacite]
  );

  const currentTheme = THEMES[themeId] || THEMES.midnight;
  const valeur = useMemo(() => ({ theme: currentTheme, themeId, setTheme, themes: Object.values(THEMES) }), [currentTheme, themeId, setTheme]);

  return (
    <ThemeContext.Provider value={valeur}>
      <View style={s.flex}>
        {children}
        {voile ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.voile, { backgroundColor: voile, opacity: opacite }]} /> : null}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  voile: { zIndex: 1000000, elevation: 1000 },
});
