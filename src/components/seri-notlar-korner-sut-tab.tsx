"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import type { SeriCategoryBlock, SeriStatValue } from "@/lib/seri-notlar/types";
import { LOW_SAMPLE_THRESHOLD } from "@/lib/seri-notlar/helpers";

import styles from "./seri-notlar-kart-tab.module.css";

const CORNER_AVG_KEYS = [
  "corners_for",
  "corners_against",
  "corners_total",
  "corners_home",
  "corners_away",
] as const;

const CORNER_THRESHOLD_KEYS_FULL = [
  "corners_o7.5",
  "corners_o8.5",
  "corners_o9.5",
  "corners_o10.5",
  "team_corners_ge_3",
  "team_corners_ge_4",
  "team_corners_ge_5",
] as const;

const CORNER_THRESHOLD_KEYS_COMPACT = [
  "corners_o8.5",
  "corners_o9.5",
  "team_corners_ge_4",
] as const;

const SHOT_KEYS = [
  "shots",
  "sot",
  "conversion",
  "opp_shots",
  "possession",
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

function Chip({
  stat,
  tone,
  missingLabel,
}: {
  stat: SeriStatValue | null;
  tone: "grey" | "green";
  missingLabel: string;
}) {
  const available = Boolean(stat?.available && stat.value != null);
  const high =
    tone === "green" &&
    available &&
    stat?.rate != null &&
    Number.isFinite(stat.rate) &&
    stat.rate >= HIGH_RATE;
  return (
    <span
      className={styles.chip}
      data-tone={high ? "high" : tone}
      data-available={available}
    >
      {available ? stat!.value : missingLabel}
    </span>
  );
}

function SectionRows({
  keys,
  homeBlock,
  awayBlock,
  t,
  chipTone,
  includeMissingLabels = false,
}: {
  keys: readonly string[];
  homeBlock: SeriCategoryBlock | null;
  awayBlock: SeriCategoryBlock | null;
  t: (source: string) => string;
  chipTone: "grey" | "green";
  /** Keep rows even when both sides lack the key (known shot metrics). */
  includeMissingLabels?: boolean;
}) {
  const missingLabel = `— ${t("No data")}`;
  const fallbackLabels: Record<string, string> = {
    shots: "Shots (avg)",
    sot: "Shots on target (avg)",
    conversion: "Shot conversion (goals / SoT)",
    opp_shots: "Opponent shots (avg)",
    possession: "Possession (avg)",
  };

  const rows = keys
    .map((key) => {
      const home = pickStat(homeBlock, key);
      const away = pickStat(awayBlock, key);
      const labelEn = home?.labelEn ?? away?.labelEn ?? fallbackLabels[key];
      if (!labelEn) return null;
      if (!includeMissingLabels && !home && !away) return null;
      const sample = Math.max(home?.sampleSize ?? 0, away?.sampleSize ?? 0);
      return { key, labelEn, home, away, sample };
    })
    .filter((row): row is NonNullable<typeof row> => row != null);

  if (!rows.length) {
    return <p className={styles.empty}>{t("Data not available")}</p>;
  }

  return (
    <ul className={styles.rows}>
      {rows.map((row) => (
        <li key={row.key}>
          <div className={styles.rowCopy}>
            <span className={styles.rowLabel}>{t(row.labelEn)}</span>
            <small>
              N={row.sample}
              {(row.home?.lowSample || row.away?.lowSample) && row.sample > 0
                ? ` · ${t("Low sample")}`
                : ""}
            </small>
          </div>
          <div className={styles.rowValues}>
            <Chip stat={row.home} tone={chipTone} missingLabel={missingLabel} />
            <Chip stat={row.away} tone={chipTone} missingLabel={missingLabel} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SeriNotlarKornerSutTab({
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

  const thresholdKeys = useMemo(
    () => (expanded ? CORNER_THRESHOLD_KEYS_FULL : CORNER_THRESHOLD_KEYS_COMPACT),
    [expanded],
  );

  return (
    <div className={styles.root}>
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

        <section className={styles.section} aria-label={t("Corners list")}>
          <h4>{t("Corners list")}</h4>
          <SectionRows
            keys={CORNER_AVG_KEYS}
            homeBlock={homeBlock}
            awayBlock={awayBlock}
            t={t}
            chipTone="grey"
          />
          <SectionRows
            keys={thresholdKeys}
            homeBlock={homeBlock}
            awayBlock={awayBlock}
            t={t}
            chipTone="green"
          />
        </section>

        <section className={styles.section} aria-label={t("Shots & play")}>
          <h4>{t("Shots & play")}</h4>
          <SectionRows
            keys={SHOT_KEYS}
            homeBlock={homeBlock}
            awayBlock={awayBlock}
            t={t}
            chipTone="grey"
            includeMissingLabels
          />
        </section>
      </article>

      {lowSample ? (
        <div className={styles.caution} role="status">
          <span className={styles.cautionIcon} aria-hidden>
            i
          </span>
          <p>
            {t(
              "N under 5 — treat corner and shot rates carefully (small sample).",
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
