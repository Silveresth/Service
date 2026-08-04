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
  },
  night: {
    id: 'night',
    label: 'Nuit Étoilée',
    icon: '🔮',
    vars: {
      '--mb-bg':           '#090514',
      '--mb-card':         '#140d28',
      '--mb-card-hover':   '#1e143b',
      '--mb-surface':      '#1b1035',
      '--mb-border':       'rgba(168,85,247,0.15)',
      '--mb-border-green': 'rgba(168,85,247,0.4)',
      '--mb-primary':      '#a855f7',
      '--mb-primary-hover':'#9333ea',
      '--mb-primary-glow': 'rgba(168,85,247,0.25)',
      '--mb-text-main':    '#faf5ff',
      '--mb-text-muted':   '#d8b4fe',
      '--mb-text-sub':     '#c084fc',
      '--mb-header-bg':    'rgba(9,5,20,0.94)',
      '--mb-nav-bg':       'rgba(9,5,20,0.97)',
      '--mb-sheet-bg':     '#0d081b',
      '--mb-input-bg':     '#06030c',
      '--mb-input-border': '#251448',
      '--mb-shadow':       'rgba(0,0,0,0.6)',
    }
  },
  forest: {
    id: 'forest',
    label: 'Forêt Royale',
    icon: '🌲',
    vars: {
      '--mb-bg':           '#050f08',
      '--mb-card':         '#0b1f12',
      '--mb-card-hover':   '#122d1b',
      '--mb-surface':      '#0e2717',
      '--mb-border':       'rgba(34,197,94,0.12)',
      '--mb-border-green': 'rgba(34,197,94,0.35)',
      '--mb-primary':      '#22c55e',
      '--mb-primary-hover':'#16a34a',
      '--mb-primary-glow': 'rgba(34,197,94,0.25)',
      '--mb-text-main':    '#f0fdf4',
      '--mb-text-muted':   '#86efac',
      '--mb-text-sub':     '#4ade80',
      '--mb-header-bg':    'rgba(5,15,8,0.94)',
      '--mb-nav-bg':       'rgba(5,15,8,0.97)',
      '--mb-sheet-bg':     '#091b0f',
      '--mb-input-bg':     '#030a05',
      '--mb-input-border': '#0f2f18',
      '--mb-shadow':       'rgba(0,0,0,0.5)',
    }
  },
  cyberpunk: {
    id: 'cyberpunk',
    label: 'Cyber Néon',
    icon: '🕹️',
    vars: {
      '--mb-bg':           '#030712',
      '--mb-card':         '#0f172a',
      '--mb-card-hover':   '#1e293b',
      '--mb-surface':      '#1e293b',
      '--mb-border':       'rgba(236,72,153,0.2)',
      '--mb-border-green': 'rgba(6,182,212,0.4)',
      '--mb-primary':      '#ec4899',
      '--mb-primary-hover':'#db2777',
      '--mb-primary-glow': 'rgba(236,72,153,0.3)',
      '--mb-text-main':    '#fdf2f8',
      '--mb-text-muted':   '#f472b6',
      '--mb-text-sub':     '#f43f5e',
      '--mb-header-bg':    'rgba(3,7,18,0.94)',
      '--mb-nav-bg':       'rgba(3,7,18,0.97)',
      '--mb-sheet-bg':     '#0b0f19',
      '--mb-input-bg':     '#090d16',
      '--mb-input-border': '#312e81',
      '--mb-shadow':       'rgba(236,72,153,0.15)',
    }
  },
  aurora: {
    id: 'aurora',
    label: 'Aurore Boréale',
    icon: '💚',
    vars: {
      '--mb-bg':           '#020b14',
      '--mb-card':         '#071926',
      '--mb-card-hover':   '#0d283c',
      '--mb-surface':      '#0a2030',
      '--mb-border':       'rgba(45,212,191,0.25)',
      '--mb-border-green': 'rgba(74,222,128,0.4)',
      '--mb-primary':      '#2dd4bf',
      '--mb-primary-hover':'#14b8a6',
      '--mb-primary-glow': 'rgba(45,212,191,0.25)',
      '--mb-text-main':    '#e0f2fe',
      '--mb-text-muted':   '#34d399',
      '--mb-text-sub':     '#4ade80',
      '--mb-header-bg':    'rgba(2,11,20,0.92)',
      '--mb-nav-bg':       'rgba(2,11,20,0.96)',
      '--mb-sheet-bg':     '#051523',
      '--mb-input-bg':     '#030f1b',
      '--mb-input-border': '#0e2b44',
      '--mb-shadow':       'rgba(0,0,0,0.5)',
    }
  },
  magma: {
    id: 'magma',
    label: 'Magma Volcan',
    icon: '🌋',
    vars: {
      '--mb-bg':           '#0f0404',
      '--mb-card':         '#1c0a0a',
      '--mb-card-hover':   '#2c1010',
      '--mb-surface':      '#240d0d',
      '--mb-border':       'rgba(239,68,68,0.25)',
      '--mb-border-green': 'rgba(244,63,94,0.4)',
      '--mb-primary':      '#dc2626',
      '--mb-primary-hover':'#b91c1c',
      '--mb-primary-glow': 'rgba(220,38,38,0.3)',
      '--mb-text-main':    '#fef2f2',
      '--mb-text-muted':   '#fca5a5',
      '--mb-text-sub':     '#f87171',
      '--mb-header-bg':    'rgba(15,4,4,0.92)',
      '--mb-nav-bg':       'rgba(15,4,4,0.96)',
      '--mb-sheet-bg':     '#160707',
      '--mb-input-bg':     '#0d0303',
      '--mb-input-border': '#2f1010',
      '--mb-shadow':       'rgba(0,0,0,0.6)',
    }
  },
  matrix: {
    id: 'matrix',
    label: 'Hacker Matrix',
    icon: '💾',
    vars: {
      '--mb-bg':           '#000000',
      '--mb-card':         '#090909',
      '--mb-card-hover':   '#121212',
      '--mb-surface':      '#0f0f0f',
      '--mb-border':       'rgba(0,255,0,0.25)',
      '--mb-border-green': 'rgba(0,255,0,0.4)',
      '--mb-primary':      '#00ff00',
      '--mb-primary-hover':'#00cc00',
      '--mb-primary-glow': 'rgba(0,255,0,0.35)',
      '--mb-text-main':    '#33ff33',
      '--mb-text-muted':   '#00ff00',
      '--mb-text-sub':     '#00aa00',
      '--mb-header-bg':    'rgba(0,0,0,0.92)',
      '--mb-nav-bg':       'rgba(0,0,0,0.96)',
      '--mb-sheet-bg':     '#050505',
      '--mb-input-bg':     '#020202',
      '--mb-input-border': '#005500',
      '--mb-shadow':       'rgba(0,255,0,0.1)',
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
