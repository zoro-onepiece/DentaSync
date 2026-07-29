import { createContext, useContext, useCallback, useState } from 'react';

const ThemeContext = createContext(null);

const DEFAULT_THEME = { primary: '#2563eb', secondary: '#0f766e', accent: '#f59e0b' };

/**
 * Applies a clinic's branding by writing CSS variables on :root. Tailwind's
 * `brand.*` colors read these vars, so the whole UI recolors per tenant.
 */
function applyTheme(theme) {
  const t = { ...DEFAULT_THEME, ...(theme || {}) };
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', t.primary);
  root.style.setProperty('--brand-secondary', t.secondary);
  root.style.setProperty('--brand-accent', t.accent);
  return t;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(DEFAULT_THEME);

  const setTheme = useCallback((next) => {
    setThemeState(applyTheme(next));
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
