"use client";

import {
  europeCupLabel,
  europeCupRankLabel,
  europeCupTitle,
  type EuropeCupCode,
  type TeamEuropeCupProfile,
} from "@/lib/europe-cup-shared";

import styles from "./europe-cup-badges.module.css";

type EuropeCupBadgesProps = {
  profile?: TeamEuropeCupProfile | null;
  locale?: "tr" | "en";
  compact?: boolean;
  /** When true, show "ŞL #12" style rank from league-phase table. */
  showRank?: boolean;
};

export function EuropeCupBadges({
  profile,
  locale = "tr",
  compact = true,
  showRank = false,
}: EuropeCupBadgesProps) {
  if (!profile || profile.cups.length === 0) return null;

  return (
    <span className={styles.row} aria-label={locale === "tr" ? "Avrupa kupaları" : "European cups"}>
      {profile.cups.map((cup) => {
        const label = showRank
          ? europeCupRankLabel(cup.code, cup.tableRank, locale)
          : europeCupLabel(cup.code as EuropeCupCode, locale);
        const titleParts = [europeCupTitle(cup.code, locale)];
        if (cup.tableRank != null) titleParts.push(`#${cup.tableRank}`);
        titleParts.push(
          `${cup.matchesPlayed} ${locale === "tr" ? "maç" : "matches"}`,
        );
        return (
          <span
            key={cup.code}
            className={styles.badge}
            data-cup={cup.code}
            title={titleParts.join(" · ")}
          >
            {label}
          </span>
        );
      })}
      {!compact && profile.cups.length > 0 ? (
        <span className={styles.hint}>
          {profile.cups.map((cup) => europeCupTitle(cup.code as EuropeCupCode, locale)).join(" · ")}
        </span>
      ) : null}
    </span>
  );
}
