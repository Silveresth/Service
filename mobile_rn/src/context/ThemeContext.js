import React, { createContext, useCallback, useContext, useMemo, useState, useEffect } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* Deux thèmes seulement (interface « facile pour tous ») : clair par défaut, lisible
   en plein soleil, et sombre. Couleurs à fort contraste ; le vert veut toujours dire
   « continuer / valider ». Les anciens identifiants enregistrés retombent sur le clair. */
export const THEMES = {
  light: {
    id: 'light',
    label: 'Clair',
    bg: '#f4f6f8',
    card: '#ffffff',
    cardHover: '#eef2f6',
    surface: '#eaf0f4',
    border: '#cfd8e3',
    borderGreen: '#047857',
    primary: '#047857',
    primaryHover: '#065f46',
    primaryGlow: 'rgba(4,120,87,0.12)',
    textMain: '#0b1220',
    textMuted: '#334155',
    textSub: '#475569',
    headerBg: '#ffffff',
    navBg: '#ffffff',
    sheetBg: '#ffffff',
    inputBg: '#ffffff',
    inputBorder: '#94a3b8',
    shadow: 'rgba(15,23,42,0.08)',
    statusBarStyle: 'dark',
  },
  midnight: {
    id: 'midnight',
    label: 'Sombre',
    bg: '#0b1329',
    card: '#132040',
    cardHover: '#1c2e5c',
    surface: '#18274d',
    border: '#2d4682',
    borderGreen: '#10b981',
    primary: '#059669',
    primaryHover: '#047857',
    primaryGlow: 'rgba(16,185,129,0.18)',
    textMain: '#ffffff',
    textMuted: '#cbd5e1',
    textSub: '#a5b4c8',
    headerBg: '#0b1329',
    navBg: '#0b1329',
    sheetBg: '#132040',
    inputBg: '#080d1d',
    inputBorder: '#4b6398',
    shadow: 'rgba(0,0,0,0.5)',
    statusBarStyle: 'light',
  },
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState('light');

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

  const currentTheme = THEMES[themeId] || THEMES.light;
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
