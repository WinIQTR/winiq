"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import type { SeriCategoryBlock, SeriStatValue } from "@/lib/seri-notlar/types";
import { LOW_SAMPLE_THRESHOLD } from "@/lib/seri-notlar/helpers";

import styles from "./seri-notlar-kart-tab.module.css";

const SCORE_KEYS_COMPACT = ["top_scores"] as const;
const SCORE_KEYS_FULL = ["top_scores", "home_scores", "away_scores", "ht_scores"] as const;

const RATE_KEYS_COMPACT = [
  "goals_2_3",
  "o15",
  "o25",
  "o35",
  "btts",
] as const;

const RATE_KEYS_FULL = [
  "goals_0_1",
  "goals_2_3",
  "goals_4_6",
  "goals_7p",
  "o15",
  "o25",
  "o35",
  "btts",
] as const;

const HIGH_RATE = 0.6;

type Props = {
  homeTeam: string;
  awayTeam: string;
  homeLogoUrl?: string | null;
  awayLogoUrl?: string | null;
  homeBlock: SeriCategoryBlock | null;
  awayBlock: SeriCategoryBlock | null;
  t: (source: string) => string;
};

function TeamMark({
  src,
  name,
  size = 28,
}: {
  src: string | null | undefined;
  name: string;
  size?: number;
}) {
  if (src) {
    return (
      <Image
        className={styles.logo}
        src={src}
        alt=""
        width={size}
        height={size}
        unoptimized
      />
    );
  }
  return (
    <span className={styles.logoFall} style={{ width: size, height: size }} aria-hidden>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function pickStat(
  block: SeriCategoryBlock | null,
  key: string,
): SeriStatValue | null {
  return block?.stats.find((stat) => stat.key === key) ?? null;
}

function parseScoreChips(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function ScorePills({ value }: { value: string | null | undefined }) {
  const chips = parseScoreChips(value);
  if (!chips.length) {
    return <span className={styles.chip} data-available="false">—</span>;
  }
  return (
    <div className={styles.pillRow}>
      {chips.map((chip) => (
        <span key={chip} className={styles.scorePill}>
          {chip}
        </span>
      ))}
    </div>
  );
}

function RateMeter({
  stat,
}: {
  stat: SeriStatValue | null;
}) {
  const available = Boolean(stat?.available && stat.rate != null);
  const pct = available ? Math.round(Math.max(0, Math.min(1, stat!.rate!)) * 100) : 0;
  const high = available && (stat!.rate ?? 0) >= HIGH_RATE;
  return (
    <div className={styles.meter} data-available={available}>
      <div className={styles.meterTrack} aria-hidden>
        <span
          className={styles.meterFill}
          data-tone={high ? "high" : "base"}
          style={{ width: available ? `${pct}%` : "0%" }}
        />
      </div>
      <span className={styles.meterValue} data-tone={high ? "high" : "base"}>
        {available ? `%${pct}` : "—"}
      </span>
    </div>
  );
}

export function SeriNotlarSkorDagilimiTab({
  homeTeam,
  awayTeam,
  homeLogoUrl = null,
  awayLogoUrl = null,
  homeBlock,
  awayBlock,
  t,
}: Props) {
  const [expanded, setExpanded] = useState(true);

  const sampleN = Math.max(
    homeBlock?.meta.sampleSize ?? 0,
    awayBlock?.meta.sampleSize ?? 0,
  );
  const lowSample =
    sampleN > 0 && sampleN < LOW_SAMPLE_THRESHOLD
      ? true
      : Boolean(homeBlock?.meta.lowSample || awayBlock?.meta.lowSample);

  const scoreKeys = useMemo(
    () => (expanded ? SCORE_KEYS_FULL : SCORE_KEYS_COMPACT),
    [expanded],
  );
  const rateKeys = useMemo(
    () => (expanded ? RATE_KEYS_FULL : RATE_KEYS_COMPACT),
    [expanded],
  );

  const teamGoalsHome = pickStat(homeBlock, "team_goals");
  const teamGoalsAway = pickStat(awayBlock, "team_goals");

  return (
    <div className={styles.root}>
      <article className={styles.card}>
        <div className={styles.cardTitle}>
          <h4>{t("Score distribution")}</h4>
        </div>
        <header className={styles.cardHead}>
          <div className={styles.team}>
            <TeamMark src={homeLogoUrl} name={homeTeam} />
            <strong>{homeTeam}</strong>
          </div>
          <span className={styles.vs} aria-hidden>
            vs
          </span>
          <div className={styles.team} data-side="away">
            <TeamMark src={awayLogoUrl} name={awayTeam} />
            <strong>{awayTeam}</strong>
          </div>
        </header>

        <section className={styles.section} aria-label={t("Most common FT scores")}>
          <ul className={styles.rows}>
            {scoreKeys.map((key) => {
              const home = pickStat(homeBlock, key);
              const away = pickStat(awayBlock, key);
              const labelEn = home?.labelEn ?? away?.labelEn;
              if (!labelEn) return null;
              return (
                <li key={key} className={styles.scoreRow}>
                  <div className={styles.rowCopy}>
                    <span className={styles.rowLabel}>{t(labelEn)}</span>
                    <small>
                      N={Math.max(home?.sampleSize ?? 0, away?.sampleSize ?? 0)}
                    </small>
                  </div>
                  <div className={styles.scoreCols}>
                    <ScorePills value={home?.value} />
                    <ScorePills value={away?.value} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.section} aria-label={t("Total goal bands")}>
          <h4>{t("Total goal bands")}</h4>
          <ul className={styles.rows}>
            {rateKeys.map((key) => {
              const home = pickStat(homeBlock, key);
              const away = pickStat(awayBlock, key);
              const labelEn = home?.labelEn ?? away?.labelEn;
              if (!labelEn) return null;
              return (
                <li key={key}>
                  <div className={styles.rowCopy}>
                    <span className={styles.rowLabel}>{t(labelEn)}</span>
                    <small>
                      N={Math.max(home?.sampleSize ?? 0, away?.sampleSize ?? 0)}
                    </small>
                  </div>
                  <div className={styles.meterCols}>
                    <RateMeter stat={home} />
                    <RateMeter stat={away} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {(teamGoalsHome?.available || teamGoalsAway?.available) && expanded ? (
          <section className={styles.section} aria-label={t("Team goals 0 / 1 / 2 / 3+")}>
            <h4>{t("Team goals 0 / 1 / 2 / 3+")}</h4>
            <div className={styles.teamGoalRow}>
              <span className={styles.chip} data-tone="grey">
                {teamGoalsHome?.value ?? "—"}
              </span>
              <span className={styles.chip} data-tone="grey">
                {teamGoalsAway?.value ?? "—"}
              </span>
            </div>
          </section>
        ) : null}
      </article>

      {lowSample ? (
        <div className={styles.caution} role="status">
          <span className={styles.cautionIcon} aria-hidden>
            i
          </span>
          <p>
            {t(
              "N under 5 — treat score distribution rates carefully (small sample).",
            )}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        className={styles.toggle}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? t("Show less") : `${t("All statistics")} >`}
      </button>
    </div>
  );
}
