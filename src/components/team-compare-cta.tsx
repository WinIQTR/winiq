"use client";

import Link from "next/link";

import { useLanguage } from "@/components/language-provider";
import { teamComparePath } from "@/lib/team-full-compare-shared";

import styles from "./team-compare-cta.module.css";

type Props = {
  matchId: number;
  /** Compact chip vs full-width button. */
  size?: "sm" | "md";
  className?: string;
  /** Stop parent card click handlers. */
  stopPropagation?: boolean;
};

export function TeamCompareCta({
  matchId,
  size = "md",
  className,
  stopPropagation = true,
}: Props) {
  const { t } = useLanguage();
  if (!Number.isInteger(matchId) || matchId <= 0) return null;

  return (
    <Link
      className={`${styles.cta} ${size === "sm" ? styles.sm : ""} ${className ?? ""}`}
      href={teamComparePath(matchId)}
      onClick={(event) => {
        if (stopPropagation) event.stopPropagation();
      }}
    >
      <span className={styles.icon} aria-hidden>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 7h7M13 7h7M4 17h7M13 17h7M8 4v6M16 14v6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {t("Compare teams")}
    </Link>
  );
}
