export type AppTheme = "light" | "dark";

/** localStorage + cookie key for UI appearance (not match daypart). */
export const APP_THEME_COOKIE = "bet-project-theme";

/** Set on <html> while PageShell / admin centre is mounted (night-only). */
export const ADMIN_DARK_LOCK_ATTR = "adminDark";

export function parseAppTheme(value: string | null | undefined): AppTheme {
  return value === "dark" ? "dark" : "light";
}

/** True while an admin shell is forcing night theme. */
export function isAdminDarkLocked(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset[ADMIN_DARK_LOCK_ATTR] === "1";
}

/**
 * Pathnames that use PageShell (admin centre) — boot script + FOUC guard.
 * Member preview under /admin/members/preview keeps day/night (not PageShell).
 */
export function isAdminShellPath(pathname: string): boolean {
  if (
    pathname === "/admin/members/preview" ||
    pathname.startsWith("/admin/members/preview/")
  ) {
    return false;
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  const roots = [
    "/predictions",
    "/special",
    "/coupons",
    "/evaluation",
    "/operations",
    "/settings",
    "/prediction-results",
    "/match-result-performance",
    "/teams",
    "/top-scorers",
    "/value-bets",
    "/players",
    "/fixtures",
  ];
  return roots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}
