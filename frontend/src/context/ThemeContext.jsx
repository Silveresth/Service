import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

// Palettes disponibles (voir styles/theme.css). `dark` pilote data-theme pour les anciennes règles.
export const PALETTES = [
  { id: 'argile', label: 'Argile', hint: 'Clair, terre cuite', dark: false, swatch: ['#f5f1ea', '#b4532a', '#2f5d50'] },
  { id: 'sauge',  label: 'Sauge',  hint: 'Clair, vert sauge',  dark: false, swatch: ['#f6f7f3', '#56704a', '#8a6a2f'] },
  { id: 'marine', label: 'Marine', hint: 'Clair, bleu nuit',   dark: false, swatch: ['#f5f5fa', '#14146b', '#6b6bd6'] },
  { id: 'ebene',  label: 'Ébène',  hint: 'Sombre, chaud',      dark: true,  swatch: ['#0d0b08', '#6f8a5f', '#e0a95e'] },
  { id: 'minuit', label: 'Minuit', hint: 'Sombre, encre',      dark: true,  swatch: ['#0a0b18', '#6b6bd6', '#e8bb72'] },
];

const byId = (id) => PALETTES.find(p => p.id === id);

function initialPalette() {
  try {
    const stored = localStorage.getItem('palette');
    if (stored && byId(stored)) return stored;
    // Ancien réglage clair/sombre
    const legacy = localStorage.getItem('theme');
    if (legacy === 'dark') return 'ebene';
    if (legacy === 'light') return 'argile';
  } catch (e) {}
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'ebene' : 'argile';
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }) {
  const [palette, setPaletteState] = useState(initialPalette);
  const current = byId(palette) || PALETTES[0];
  const darkMode = current.dark;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', current.id);
    root.setAttribute('data-theme', current.dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', current.swatch[0]);
    try {
      localStorage.setItem('palette', current.id);
      localStorage.setItem('theme', current.dark ? 'dark' : 'light');
    } catch (e) {}
  }, [current]);

  const setPalette = (id) => { if (byId(id)) setPaletteState(id); };

  // Bascule clair/sombre conservée pour les composants existants
  const toggleTheme = () => setPaletteState(prev => (byId(prev)?.dark ? 'argile' : 'ebene'));

  return (
    <ThemeContext.Provider value={{ darkMode, toggleTheme, palette: current.id, setPalette, palettes: PALETTES }}>
      {children}
    </ThemeContext.Provider>
  );
}
