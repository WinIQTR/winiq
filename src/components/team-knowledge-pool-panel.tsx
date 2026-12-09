import Link from "next/link";

import type { TeamKnowledgePool } from "@/lib/team-knowledge-pool";
import { formatStreakFact } from "@/lib/team-streak-facts-shared";
import { teamHubPath } from "@/lib/team-hub-shared";

import styles from "./team-knowledge-pool-panel.module.css";

function pct(rate: number | null): string {
  if (rate == null) return "—";
  return `${Math.round(rate * 100)}%`;
}

function num(value: number | null, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function TeamKnowledgePoolPanel({
  pool,
  t,
  compact = false,
}: {
  pool: TeamKnowledgePool;
  t: (source: string) => string;
  compact?: boolean;
}) {
  const form = pool.formL10;
  const odds = pool.odds;

  return (
    <section
      className={styles.panel}
      aria-label={t("Team knowledge pool")}
      data-compact={compact ? "true" : undefined}
    >
      <header className={styles.head}>
        <div>
          <h2>{t("Team knowledge pool")}</h2>
          <p>
            {t("Form averages and Neon aggregates")}
            {pool.opponentName ? (
              <>
                {" · "}
                {t("vs")}{" "}
                {pool.opponentId ? (
                  <Link href={teamHubPath(pool.opponentId)}>{pool.opponentName}</Link>
                ) : (
                  pool.opponentName
                )}
              </>
            ) : null}
          </p>
        </div>
        <Link className={styles.hubLink} href={teamHubPath(pool.teamId)}>
          {pool.teamName}
        </Link>
      </header>

      <div className={styles.formGrid}>
        <div>
          <span>{t("L5 record")}</span>
          <strong>
            {pool.formL5.wins}-{pool.formL5.draws}-{pool.formL5.losses}
          </strong>
        </div>
        <div>
          <span>{t("L10 PPG")}</span>
          <strong>{num(form.ppg, 2)}</strong>
        </div>
        <div>
          <span>{t("GF / GA avg")}</span>
          <strong>
            {num(form.gfAvg)} / {num(form.gaAvg)}
          </strong>
        </div>
        <div>
          <span>{t("O2.5 / BTTS")}</span>
          <strong>
            {pct(form.over25Rate)} / {pct(form.bttsRate)}
          </strong>
        </div>
        <div>
          <span>{t("Unbeaten streak")}</span>
          <strong>{form.unbeatenStreak}</strong>
        </div>
        <div>
          <span>{t("Avg possession")}</span>
          <strong>
            {pool.stats.avgPossession != null
              ? `${num(pool.stats.avgPossession)}%`
              : "—"}
          </strong>
        </div>
        <div>
          <span>{t("Avg shots / SoT")}</span>
          <strong>
            {num(pool.stats.avgShots)} / {num(pool.stats.avgShotsOnTarget)}
          </strong>
        </div>
        <div>
          <span>{t("Avg corners")}</span>
          <strong>{num(pool.stats.avgCorners)}</strong>
        </div>
      </div>

      {odds.currentOdds != null || odds.bands.some((b) => b.sampleSize > 0) ? (
        <div className={styles.oddsBlock}>
          <h3>{t("Odds band performance")}</h3>
          {odds.currentOdds != null ? (
            <p className={styles.oddsNow}>
              {t("Current odd")} <b>{odds.currentOdds.toFixed(2)}</b>
              {odds.impliedWinPct != null ? (
                <>
                  {" · "}
                  {t("Implied")} <b>{odds.impliedWinPct}%</b>
                </>
              ) : null}
              {odds.historicalWinPct != null ? (
                <>
                  {" · "}
                  {t("Historical W% at band")}{" "}
                  <b>
                    {odds.historicalWinPct}% (n={odds.historicalSample})
                  </b>
                </>
              ) : (
                <>
                  {" · "}
                  {t("Historical W% sample thin")}
                </>
              )}
            </p>
          ) : (
            <p className={styles.oddsNow}>{t("No live MATCH_RESULT odd for this side.")}</p>
          )}
          {!compact ? (
            <ul className={styles.bandList}>
              {odds.bands
                .filter((b) => b.sampleSize > 0)
                .map((b) => (
                  <li key={b.bandKey} data-active={b.bandKey === odds.bandKey ? "true" : undefined}>
                    <span>{b.label}</span>
                    <strong>
                      {b.historicalWinPct != null ? `${b.historicalWinPct}%` : "—"}
                      <small> n={b.sampleSize}</small>
                    </strong>
                  </li>
                ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {pool.h2hVsOpponent && pool.h2hVsOpponent.sampleSize > 0 ? (
        <div className={styles.h2h}>
          <h3>{t("H2H vs opponent")}</h3>
          <p>
            {pool.h2hVsOpponent.wins}-{pool.h2hVsOpponent.draws}-{pool.h2hVsOpponent.losses}
            {" · "}
            GF/GA {num(pool.h2hVsOpponent.gfAvg)}/{num(pool.h2hVsOpponent.gaAvg)}
            {" · "}
            n={pool.h2hVsOpponent.sampleSize}
          </p>
        </div>
      ) : null}

      {pool.streakFacts.length ? (
        <ul className={styles.streaks}>
          {pool.streakFacts.map((fact) => (
            <li key={`${fact.kind}-${fact.sourceEn}`}>
              {formatStreakFact(fact, t)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
