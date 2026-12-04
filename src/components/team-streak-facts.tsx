import type { CSSProperties } from "react";

import {
  formatStreakFact,
  type StreakFact,
} from "@/lib/team-streak-facts-shared";

import styles from "./team-streak-facts.module.css";

type Props = {
  facts: StreakFact[];
  insufficient?: boolean;
  updatedAt?: string | null;
  locale?: "tr" | "en";
  /** Dictionary translate for English source strings. */
  t?: (source: string) => string;
  /** `strip` = inline list-card foot (label + marquee, no panel chrome). */
  variant?: "panel" | "strip";
};

function formatUpdatedAt(value: string, locale: "tr" | "en") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(date);
}

function factKey(fact: StreakFact) {
  return `${fact.kind}-${fact.sourceEn}-${fact.sampleSize}-${fact.teamRole}`;
}

function MarqueeSequence({
  labels,
  facts,
  copy,
}: {
  labels: string[];
  facts: StreakFact[];
  copy: "primary" | "dup";
}) {
  return (
    <span className={styles.marqueeSequence} data-copy={copy}>
      {labels.map((label, index) => (
        <span
          key={`${copy}-${factKey(facts[index]!)}`}
          className={styles.marqueeItem}
          data-zebra={index % 2 === 0 ? "dark" : "light"}
        >
          <span className={styles.marqueeText}>{label}</span>
          <span className={styles.marqueeSep} aria-hidden="true">
            ·
          </span>
        </span>
      ))}
    </span>
  );
}

function IconBars() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 18V11M12 18V6M19 18v-8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TeamStreakFacts({
  facts,
  insufficient = false,
  updatedAt = null,
  locale = "tr",
  t = (s) => s,
  variant = "panel",
}: Props) {
  if (!facts.length && !insufficient) return null;

  const title = t("Recent form notes");
  const empty = t("Not enough finished matches for streak notes.");
  const updatedLabel = t("Form data updated");
  const stamp = updatedAt ? formatUpdatedAt(updatedAt, locale) : null;
  const labels = facts.map((fact) => formatStreakFact(fact, t));
  const trackStyle = {
    "--marquee-duration": `${Math.max(18, labels.length * 9)}s`,
  } as CSSProperties;

  const marquee = facts.length ? (
    <div className={styles.marquee} role="region" aria-label={title}>
      <p className={styles.srOnly}>{labels.join(" · ")}</p>
      <div className={styles.marqueeViewport} aria-hidden="true">
        <div className={styles.marqueeTrack} style={trackStyle}>
          <MarqueeSequence labels={labels} facts={facts} copy="primary" />
          <MarqueeSequence labels={labels} facts={facts} copy="dup" />
        </div>
      </div>
    </div>
  ) : (
    <p className={styles.empty}>{empty}</p>
  );

  if (variant === "strip") {
    return (
      <section className={styles.strip} aria-label={title}>
        <span className={styles.stripLabel}>
          <IconBars />
          {title}
        </span>
        <span className={styles.stripSep} aria-hidden="true" />
        <div className={styles.stripBody}>{marquee}</div>
      </section>
    );
  }

  return (
    <section className={styles.root} aria-label={title}>
      <header className={styles.head}>
        <h3>{title}</h3>
        {stamp ? (
          <time dateTime={updatedAt ?? undefined} title={updatedLabel}>
            {stamp}
          </time>
        ) : null}
      </header>
      {marquee}
      <p className={styles.disclaimer}>
        {t("Streak notes are descriptive only — not a prediction guarantee.")}
      </p>
    </section>
  );
}
