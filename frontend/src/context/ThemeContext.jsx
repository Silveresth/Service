// ThemeContext supprimé : le thème sombre a été retiré.
// Pour éviter les crashes sur les imports existants, on expose un provider no-op.

export function useTheme() {
  return { darkMode: false, toggleTheme: () => {} };
}

export function ThemeProvider({ children }) {
  return children;
}

