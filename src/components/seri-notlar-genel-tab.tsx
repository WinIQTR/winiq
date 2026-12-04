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

const HIGHER_BETTER = new Set([
  "ppg",
  "gf_avg",
  "gd",
  "scored_rate",
  "clean_sheet",
  "btts",
  "first_goal_win",
  "trail_ppg",
  "ht_lead_win",
  "ht_trail_ppg",
]);

const LOWER_BETTER = new Set(["ga_avg", "conceded_rate"]);

type Props = {
  homeTeam: string;
  awayTeam: string;
  homeLogoUrl?: string | null;
  awayLogoUrl?: string | null;
  homeBlock: SeriCategoryBlock | null;
  awayBlock: SeriCategoryBlock | null;
  t: (source: string) => string;
  provider?: string | null;
  updatedStamp?: string | null;
};

function TeamMark({
  src,
  name,
  size = 32,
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

function formPoints(letters: string[]): number {
  return letters.reduce((sum, letter) => {
    if (letter === "G") return sum + 3;
    if (letter === "B") return sum + 1;
    return sum;
  }, 0);
}

function parseComparable(stat: SeriStatValue | null): number | null {
  if (!stat?.available || stat.value == null) return null;
  if (stat.rate != null && Number.isFinite(stat.rate)) return stat.rate;
  const cleaned = stat.value.replace("%", "").replace(",", ".").replace(/[^\d.+-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function betterSide(
  key: string,
  home: SeriStatValue | null,
  away: SeriStatValue | null,
): "home" | "away" | "tie" | null {
  if (key === "form") {
    const homeForm = parseForm(home?.value);
    const awayForm = parseForm(away?.value);
    if (!homeForm.letters.length || !awayForm.letters.length) return null;
    const hp = formPoints(homeForm.letters);
    const ap = formPoints(awayForm.letters);
    if (hp === ap) return "tie";
    return hp > ap ? "home" : "away";
  }

  const h = parseComparable(home);
  const a = parseComparable(away);
  if (h == null || a == null) return null;
  if (h === a) return "tie";
  if (LOWER_BETTER.has(key)) return h < a ? "home" : "away";
  if (HIGHER_BETTER.has(key)) return h > a ? "home" : "away";
  return h > a ? "home" : "away";
}

function FormCell({
  stat,
  insufficientLabel,
  win,
}: {
  stat: SeriStatValue | null;
  insufficientLabel: string;
  win?: boolean;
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
    <div className={styles.formCell} data-win={win ? "true" : undefined}>
      <div className={styles.formSquares} aria-label={stat.value}>
        {letters.map((letter, index) => (
          <span
            key={`${letter}-${index}`}
            className={`${styles.formSquare} ${styles.formCircle}`}
            data-result={letter}
          >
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
  win = false,
}: {
  stat: SeriStatValue | null;
  insufficientLabel: string;
  win?: boolean;
}) {
  const available = Boolean(stat?.available && stat.value != null);
  if (!available) {
    return (
      <span className={styles.chip} data-available="false">
        {insufficientLabel}
      </span>
    );
  }
  return (
    <span
      className={styles.chip}
      data-tone={win ? "better" : "grey"}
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
  provider = null,
  updatedStamp = null,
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

  const source =
    provider ??
    homeBlock?.meta.provider ??
    awayBlock?.meta.provider ??
    "API_FOOTBALL";

  return (
    <div className={`${styles.root} ${styles.genel}`}>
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
          <span className={styles.vs} aria-hidden>
            vs
          </span>
          <div className={styles.team}>
            <TeamMark src={homeLogoUrl} name={homeTeam} />
            <strong>{homeTeam}</strong>
          </div>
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
              const better = betterSide(key, home, away);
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
                      <FormCell
                        stat={home}
                        insufficientLabel={insufficientLabel}
                        win={better === "home"}
                      />
                      <FormCell
                        stat={away}
                        insufficientLabel={insufficientLabel}
                        win={better === "away"}
                      />
                    </div>
                  ) : (
                    <div className={styles.rowValues}>
                      <CapsuleChip
                        stat={home}
                        insufficientLabel={insufficientLabel}
                        win={better === "home"}
                      />
                      <CapsuleChip
                        stat={away}
                        insufficientLabel={insufficientLabel}
                        win={better === "away"}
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

      <footer className={styles.genelFoot}>
        <dl className={styles.glossary}>
          <div>
            <dt>{t("Points per game")}</dt>
            <dd>
              {t(
                "Average points taken per finished match in the sample (3 for a win).",
              )}
            </dd>
          </div>
          <div>
            <dt>{t("BTTS rate")}</dt>
            <dd>
              {t(
                "Share of sample matches where both teams scored (KG Var).",
              )}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          className={styles.toggle}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t("Show less") : `${t("All statistics")} >`}
        </button>

        <p className={styles.metaLine}>
          {t("Provider")}: {source}
          {updatedStamp ? ` · ${t("Updated")}: ${updatedStamp}` : ""}
        </p>
      </footer>
    </div>
  );
}
