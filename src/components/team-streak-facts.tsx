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

export function TeamStreakFacts({
  facts,
  insufficient = false,
  updatedAt = null,
  locale = "tr",
  t = (s) => s,
}: Props) {
  if (!facts.length && !insufficient) return null;

  const title = t("Recent form notes");
  const empty = t("Not enough finished matches for streak notes.");
  const updatedLabel = t("Form data updated");
  const stamp = updatedAt ? formatUpdatedAt(updatedAt, locale) : null;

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
      {facts.length ? (
        <ul className={styles.list}>
          {facts.map((fact) => (
            <li key={`${fact.kind}-${fact.sourceEn}-${fact.sampleSize}-${fact.teamRole}`}>
              {formatStreakFact(fact, t)}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>{empty}</p>
      )}
      <p className={styles.disclaimer}>
        {t("Streak notes are descriptive only — not a prediction guarantee.")}
      </p>
    </section>
  );
}
