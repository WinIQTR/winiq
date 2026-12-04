"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import type { SeriCategoryBlock, SeriStatValue } from "@/lib/seri-notlar/types";
import { LOW_SAMPLE_THRESHOLD } from "@/lib/seri-notlar/helpers";

import styles from "./seri-notlar-kart-tab.module.css";

const CORE_KEYS = [
  "form",
  "ppg",
  "gf_avg",
  "ga_avg",
  "gd",
  "scored_rate",
  "conceded_rate",
  "clean_sheet",
  "btts",
] as const;

const EXTRA_KEYS = [
  "first_goal_win",
  "trail_ppg",
  "ht_lead_win",
  "ht_trail_ppg",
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

function parseForm(value: string | null | undefined): {
  letters: string[];
  summary: string | null;
} {
  if (!value) return { letters: [], summary: null };
  const match = value.trim().match(/^([GBMWwDdLl]+)\s*(\([^)]*\))?/);
  if (!match) return { letters: [], summary: value };
  const letters = match[1]!
    .toUpperCase()
    .replaceAll("W", "G")
    .replaceAll("D", "B")
    .replaceAll("L", "M")
    .split("");
  return { letters, summary: match[2] ?? null };
}

function FormCell({
  stat,
  insufficientLabel,
}: {
  stat: SeriStatValue | null;
  insufficientLabel: string;
}) {
  if (!stat?.available || !stat.value) {
    return (
      <span className={styles.chip} data-available="false">
        {insufficientLabel}
      </span>
    );
  }
  const { letters, summary } = parseForm(stat.value);
  if (!letters.length) {
    return (
      <span className={styles.chip} data-tone="grey">
        {stat.value}
      </span>
    );
  }
  return (
    <div className={styles.formCell}>
      <div className={styles.formSquares} aria-label={stat.value}>
        {letters.map((letter, index) => (
          <span key={`${letter}-${index}`} className={styles.formSquare} data-result={letter}>
            {letter}
          </span>
        ))}
      </div>
      {summary ? <span className={styles.formSummary}>{summary}</span> : null}
    </div>
  );
}

function CapsuleChip({
  stat,
  insufficientLabel,
  highlightPositiveGd = false,
}: {
  stat: SeriStatValue | null;
  insufficientLabel: string;
  highlightPositiveGd?: boolean;
}) {
  const available = Boolean(stat?.available && stat.value != null);
  if (!available) {
    return (
      <span className={styles.chip} data-available="false">
        {insufficientLabel}
      </span>
    );
  }
  const highRate =
    stat!.rate != null && Number.isFinite(stat!.rate) && stat!.rate >= HIGH_RATE;
  const positiveGd =
    highlightPositiveGd && typeof stat!.value === "string" && stat!.value.startsWith("+");
  return (
    <span
      className={styles.chip}
      data-tone={highRate || positiveGd ? "high" : "grey"}
      data-available="true"
    >
      {stat!.value}
    </span>
  );
}

export function SeriNotlarGenelTab({
  homeTeam,
  awayTeam,
  homeLogoUrl = null,
  awayLogoUrl = null,
  homeBlock,
  awayBlock,
  t,
}: Props) {
  const [expanded, setExpanded] = useState(true);
  const insufficientLabel = t("Insufficient data");

  const sampleN = Math.max(
    homeBlock?.meta.sampleSize ?? 0,
    awayBlock?.meta.sampleSize ?? 0,
  );
  const lowSample =
    sampleN > 0 && sampleN < LOW_SAMPLE_THRESHOLD
      ? true
      : Boolean(homeBlock?.meta.lowSample || awayBlock?.meta.lowSample);

  const keys = useMemo(
    () => (expanded ? [...CORE_KEYS, ...EXTRA_KEYS] : [...CORE_KEYS]),
    [expanded],
  );

  return (
    <div className={styles.root}>
      <div className={styles.legend} aria-label="G B M">
        <span data-result="G">
          <i>G</i> {t("Win")}
        </span>
        <span data-result="B">
          <i>B</i> {t("Draw")}
        </span>
        <span data-result="M">
          <i>M</i> {t("Loss")}
        </span>
      </div>

      <article className={styles.card}>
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

        <section className={styles.section} aria-label={t("General form")}>
          <ul className={styles.rows}>
            {keys.map((key) => {
              const home = pickStat(homeBlock, key);
              const away = pickStat(awayBlock, key);
              const labelEn = home?.labelEn ?? away?.labelEn;
              if (!labelEn && !home && !away) return null;
              const resolvedLabel = labelEn ?? key;
              const sample = Math.max(home?.sampleSize ?? 0, away?.sampleSize ?? 0);
              return (
                <li key={key} className={key === "form" ? styles.scoreRow : undefined}>
                  <div className={styles.rowCopy}>
                    <span className={styles.rowLabel}>{t(resolvedLabel)}</span>
                    <small>
                      N={sample}
                      {(home?.lowSample || away?.lowSample) && sample > 0
                        ? ` · ${t("Low sample")}`
                        : ""}
                    </small>
                  </div>
                  {key === "form" ? (
                    <div className={styles.scoreCols}>
                      <FormCell stat={home} insufficientLabel={insufficientLabel} />
                      <FormCell stat={away} insufficientLabel={insufficientLabel} />
                    </div>
                  ) : (
                    <div className={styles.rowValues}>
                      <CapsuleChip
                        stat={home}
                        insufficientLabel={insufficientLabel}
                        highlightPositiveGd={key === "gd"}
                      />
                      <CapsuleChip
                        stat={away}
                        insufficientLabel={insufficientLabel}
                        highlightPositiveGd={key === "gd"}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </article>

      {lowSample ? (
        <div className={styles.caution} role="status">
          <span className={styles.cautionIcon} aria-hidden>
            i
          </span>
          <p>
            {t(
              "N under 5 — treat general form rates carefully (small sample).",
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
