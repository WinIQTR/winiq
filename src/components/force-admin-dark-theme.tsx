"use client";

import { useEffect } from "react";

import {
  ADMIN_DARK_LOCK_ATTR,
  APP_THEME_COOKIE,
  parseAppTheme,
} from "@/lib/app-theme";

function applyTheme(theme: "light" | "dark") {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

/**
 * Locks the admin shell (PageShell) to night/dark appearance.
 * Does not rewrite the member/public theme cookie — preference is restored on leave.
 */
export function ForceAdminDarkTheme() {
  useEffect(() => {
    document.documentElement.dataset[ADMIN_DARK_LOCK_ATTR] = "1";
    applyTheme("dark");

    return () => {
      delete document.documentElement.dataset[ADMIN_DARK_LOCK_ATTR];
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(APP_THEME_COOKIE);
      } catch {
        stored = null;
      }
      if (stored !== "dark" && stored !== "light") {
        const match = document.cookie.match(
          new RegExp(`(?:^|; )${APP_THEME_COOKIE}=([^;]*)`),
        );
        stored = match ? decodeURIComponent(match[1]) : "light";
      }
      applyTheme(parseAppTheme(stored));
    };
  }, []);

  return null;
}
