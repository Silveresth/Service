// ThemeContext (placeholder)
// Le thème sombre a été retiré : on force le mode clair partout.

export function useTheme() {
  return { darkMode: false, toggleTheme: () => {} };
}

export function ThemeProvider({ children }) {
  // S'assure que l'attribut data-theme n'existe pas
  if (typeof document !== 'undefined') {
    document.documentElement.removeAttribute('data-theme');
  }
  return children;
}


