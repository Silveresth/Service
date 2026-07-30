import React, { createContext, useContext, useState, useEffect } from 'react';

// ── Theme definitions ─────────────────────────────────────────────────────────
export const THEMES = {
  dark: {
    id: 'dark',
    label: 'Sombre',
    icon: '🌙',
    vars: {
      '--mb-bg':           '#0d1527',
      '--mb-card':         '#172133',
      '--mb-card-hover':   '#1e2b42',
      '--mb-surface':      '#1e2b40',
      '--mb-border':       'rgba(255,255,255,0.08)',
      '--mb-border-green': 'rgba(16,185,129,0.3)',
      '--mb-primary':      '#10b981',
      '--mb-primary-hover':'#059669',
      '--mb-primary-glow': 'rgba(16,185,129,0.25)',
      '--mb-text-main':    '#f8fafc',
      '--mb-text-muted':   '#94a3b8',
      '--mb-text-sub':     '#64748b',
      '--mb-header-bg':    'rgba(13,21,39,0.92)',
      '--mb-nav-bg':       'rgba(13,21,39,0.96)',
      '--mb-sheet-bg':     '#121b2d',
      '--mb-input-bg':     '#0b1329',
      '--mb-input-border': '#1e293b',
      '--mb-shadow':       'rgba(0,0,0,0.4)',
    }
  },
  light: {
    id: 'light',
    label: 'Clair',
    icon: '☀️',
    vars: {
      '--mb-bg':           '#f8fafc',
      '--mb-card':         '#ffffff',
      '--mb-card-hover':   '#f1f5f9',
      '--mb-surface':      '#e2e8f0',
      '--mb-border':       '#e2e8f0',
      '--mb-border-green': 'rgba(16,185,129,0.3)',
      '--mb-primary':      '#10b981',
      '--mb-primary-hover':'#059669',
      '--mb-primary-glow': 'rgba(16,185,129,0.12)',
      '--mb-text-main':    '#0f172a',
      '--mb-text-muted':   '#334155',
      '--mb-text-sub':     '#475569',
      '--mb-header-bg':    'rgba(248,250,252,0.95)',
      '--mb-nav-bg':       'rgba(255,255,255,0.97)',
      '--mb-sheet-bg':     '#ffffff',
      '--mb-input-bg':     '#f1f5f9',
      '--mb-input-border': '#cbd5e1',
      '--mb-shadow':       'rgba(15,23,42,0.06)',
    }
  },
  ocean: {
    id: 'ocean',
    label: 'Océan',
    icon: '🌊',
    vars: {
      '--mb-bg':           '#060e1a',
      '--mb-card':         '#0c1a2e',
      '--mb-card-hover':   '#122135',
      '--mb-surface':      '#0f1e32',
      '--mb-border':       'rgba(14,165,233,0.12)',
      '--mb-border-green': 'rgba(14,165,233,0.35)',
      '--mb-primary':      '#0ea5e9',
      '--mb-primary-hover':'#0284c7',
      '--mb-primary-glow': 'rgba(14,165,233,0.28)',
      '--mb-text-main':    '#e0f2fe',
      '--mb-text-muted':   '#7dd3fc',
      '--mb-text-sub':     '#38bdf8',
      '--mb-header-bg':    'rgba(6,14,26,0.94)',
      '--mb-nav-bg':       'rgba(6,14,26,0.97)',
      '--mb-sheet-bg':     '#091525',
      '--mb-input-bg':     '#071120',
      '--mb-input-border': '#0c2540',
      '--mb-shadow':       'rgba(0,0,0,0.5)',
    }
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    icon: '🌅',
    vars: {
      '--mb-bg':           '#120a05',
      '--mb-card':         '#1e1008',
      '--mb-card-hover':   '#271508',
      '--mb-surface':      '#231308',
      '--mb-border':       'rgba(249,115,22,0.12)',
      '--mb-border-green': 'rgba(249,115,22,0.35)',
      '--mb-primary':      '#f97316',
      '--mb-primary-hover':'#ea580c',
      '--mb-primary-glow': 'rgba(249,115,22,0.28)',
      '--mb-text-main':    '#fef3ec',
      '--mb-text-muted':   '#fbbf80',
      '--mb-text-sub':     '#fb923c',
      '--mb-header-bg':    'rgba(18,10,5,0.94)',
      '--mb-nav-bg':       'rgba(18,10,5,0.97)',
      '--mb-sheet-bg':     '#100804',
      '--mb-input-bg':     '#0e0604',
      '--mb-input-border': '#2a1508',
      '--mb-shadow':       'rgba(0,0,0,0.5)',
    }
  }
};

// ── Context ───────────────────────────────────────────────────────────────────
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(
    () => localStorage.getItem('sm_theme') || 'dark'
  );

  // Apply CSS variables whenever theme changes
  useEffect(() => {
    const theme = THEMES[themeId] || THEMES.dark;
    const root = document.documentElement;
    Object.entries(theme.vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
    // Toggle light-mode class for input placeholders etc.
    document.body.classList.toggle('theme-light', themeId === 'light');
    localStorage.setItem('sm_theme', themeId);
  }, [themeId]);

  const setTheme = (id) => {
    if (THEMES[id]) setThemeId(id);
  };

  return (
    <ThemeContext.Provider value={{ themeId, setTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
