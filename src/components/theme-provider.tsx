"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  APP_THEME_COOKIE,
  isAdminDarkLocked,
  parseAppTheme,
  type AppTheme,
} from "@/lib/app-theme";

type ThemeContextValue = {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: AppTheme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    if (typeof window === "undefined") return "light";
    return parseAppTheme(window.localStorage.getItem(APP_THEME_COOKIE));
  });

  useEffect(() => {
    // Persist member/public preference always; do not paint light over admin lock.
    try {
      window.localStorage.setItem(APP_THEME_COOKIE, theme);
    } catch {
      /* ignore quota / private mode */
    }
    document.cookie = `${APP_THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
    if (isAdminDarkLocked()) {
      applyTheme("dark");
      return;
    }
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: AppTheme) => {
    if (isAdminDarkLocked() && next === "light") return;
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    if (isAdminDarkLocked()) return;
    setThemeState((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}
