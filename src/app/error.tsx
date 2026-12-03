"use client";

import { useEffect } from "react";

import { useLanguage } from "@/components/language-provider";

import styles from "./error.module.css";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={styles.shell} data-theme="dark">
      <section className={styles.card} aria-live="assertive">
        <div className={styles.mark} data-no-translate>
          W
        </div>
        <p className={styles.brand} data-no-translate>
          WINIQ
        </p>
        <h1>{t("Something went wrong")}</h1>
        <p>
          {t(
            "An unexpected error occurred while loading the page. If the problem continues, please try again later.",
          )}
        </p>
        <button type="button" className={styles.retry} onClick={reset}>
          {t("Try again")}
        </button>
      </section>
    </main>
  );
}
