"use client";

import { useMemo } from "react";

import { translateUiText, type AppLocale } from "@/i18n/dictionaries";
import { APP_LOCALE_COOKIE } from "@/lib/app-locale";

function readClientLocale(): AppLocale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(APP_LOCALE_COOKIE);
    if (saved === "tr" || saved === "en") return saved;
  } catch {
    // ignore
  }
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${APP_LOCALE_COOKIE}=([^;]*)`),
  );
  const cookie = match?.[1];
  return cookie === "tr" ? "tr" : "en";
}

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useMemo(() => readClientLocale(), []);
  const t = (source: string) => translateUiText(source, locale);

  return (
    <html lang={locale}>
      <body>
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: "12px",
            background: "#0b1220",
            color: "#e5edf9",
            fontFamily: "sans-serif",
            textAlign: "center",
            padding: "24px",
          }}
        >
          <h1>{t("Application failed to start")}</h1>
          <p>{t("An unexpected error occurred. Please refresh the page.")}</p>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "12px 17px",
              borderRadius: "13px",
              border: 0,
              background: "#2563eb",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {t("Try again")}
          </button>
        </main>
      </body>
    </html>
  );
}
