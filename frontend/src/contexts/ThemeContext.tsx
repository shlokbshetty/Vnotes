/**
 * Theme Context Provider
 * Manages global theme state (light/dark mode) with localStorage persistence
 */

import { useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { ThemeContext, ThemeContextType } from './themeContextStore';

const THEME_STORAGE_KEY = 'vnotes-theme';
const DEFAULT_THEME = 'dark' as const;

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider = ({ children }: ThemeProviderProps) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : DEFAULT_THEME;
  });

  useEffect(() => {
    const htmlElement = document.documentElement;
    htmlElement.classList.remove('light', 'dark');
    htmlElement.classList.add(theme);
    htmlElement.setAttribute('data-theme', theme);

    const updateLocalStorage = setTimeout(() => {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }, 0);

    return () => clearTimeout(updateLocalStorage);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prevTheme) => (prevTheme === 'dark' ? 'light' : 'dark'));
  }, []);

  const value: ThemeContextType = useMemo(
    () => ({
      theme,
      toggleTheme,
    }),
    [theme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
