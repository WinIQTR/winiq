"use client";

import {
  europeCupLabel,
  europeCupTitle,
  type EuropeCupCode,
  type TeamEuropeCupProfile,
} from "@/lib/europe-cup-context";

import styles from "./europe-cup-badges.module.css";

type EuropeCupBadgesProps = {
  profile?: TeamEuropeCupProfile | null;
  locale?: "tr" | "en";
  compact?: boolean;
};

export function EuropeCupBadges({
  profile,
  locale = "tr",
  compact = true,
}: EuropeCupBadgesProps) {
  if (!profile || profile.cups.length === 0) return null;

  return (
    <span className={styles.row} aria-label={locale === "tr" ? "Avrupa kupaları" : "European cups"}>
      {profile.cups.map((cup) => (
        <span
          key={cup.code}
          className={styles.badge}
          data-cup={cup.code}
          title={`${europeCupTitle(cup.code, locale)} · ${cup.matchesPlayed} ${locale === "tr" ? "maç" : "matches"}`}
        >
          {europeCupLabel(cup.code as EuropeCupCode, locale)}
        </span>
      ))}
      {!compact && profile.cups.length > 0 ? (
        <span className={styles.hint}>
          {profile.cups.map((cup) => europeCupTitle(cup.code, locale)).join(" · ")}
        </span>
      ) : null}
    </span>
  );
}
