import Link from "next/link";

import styles from "./odds-research-board.module.css";

import type { DontMissHighlight } from "@/modules/odds-research";

const TZ = "Europe/Istanbul";

function formatKickoff(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatOdds(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

function formatAbsPct(value: number): string {
  return `%${value.toFixed(1)}`;
}

function formatHoldPct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `%${value.toFixed(1)}`;
}

export function OddsResearchDontMissStack({
  highlights,
  thresholdPct,
  matchHrefBase,
}: {
  highlights: DontMissHighlight[];
  thresholdPct: number;
  matchHrefBase?: string;
}) {
  if (!highlights.length) return null;

  return (
    <section className={styles.dontMissSection} aria-label="Kaçırma — ciddi oran sapması">
      <div className={styles.dontMissHeader}>
        <h2 className={styles.dontMissTitle}>Kaçırma</h2>
        <p className={styles.dontMissSub}>
          Ciddi oran sapması (≥ {formatAbsPct(thresholdPct)} fark). Tutma olasılığı piyasa /
          implied (bahisçi marjına göre normalize); tahmin modeli değildir. Kâr garantisi yok.
        </p>
      </div>
      <div className={styles.dontMissStack}>
        {highlights.map((item) => {
          const { row, deviationAbsPct, tutmaOlasiligiPct } = item;
          const matchLabel = `${row.homeTeam} – ${row.awayTeam}`;
          const href =
            matchHrefBase != null
              ? `${matchHrefBase.replace(/\/$/, "")}/${row.matchId}`
              : null;
          const lineSuffix =
            row.line != null && Number.isFinite(row.line) ? ` (${row.line})` : "";

          return (
            <article
              key={`${row.matchId}|${row.marketKey}|${row.selectionKey}|${row.line ?? "n"}`}
              className={styles.dontMissCard}
            >
              <div className={styles.dontMissBadgeRow}>
                <span className={styles.dontMissBadge}>Kaçırma</span>
                <span className={styles.dontMissBadgeMuted}>Ciddi oran sapması</span>
              </div>
              <div className={styles.dontMissMatch}>
                {href ? (
                  <Link href={href} className={styles.dontMissMatchLink}>
                    {matchLabel}
                  </Link>
                ) : (
                  <strong>{matchLabel}</strong>
                )}
                <span className={styles.dontMissMeta}>
                  {row.leagueName} · {formatKickoff(row.kickoffAt)}
                </span>
              </div>
              <div className={styles.dontMissMarket}>
                <span>
                  {row.marketName}
                  {lineSuffix} · {row.selectionName}
                </span>
                <span>
                  En iyi {formatOdds(row.bestOdds)}
                  {row.bestBookmakerName ? ` · ${row.bestBookmakerName}` : ""}
                </span>
              </div>
              <div className={styles.dontMissStats}>
                <div>
                  <span className={styles.dontMissStatLabel}>% fark</span>
                  <strong className={styles.dontMissStatValue}>
                    {formatAbsPct(deviationAbsPct)}
                  </strong>
                </div>
                <div>
                  <span className={styles.dontMissStatLabel}>
                    Tutma olasılığı (piyasa / implied)
                  </span>
                  <strong className={styles.dontMissStatValue}>
                    {formatHoldPct(tutmaOlasiligiPct)}
                  </strong>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
