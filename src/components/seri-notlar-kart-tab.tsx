"use client";

import Image from "next/image";

import type { SeriCategoryBlock, SeriStatValue } from "@/lib/seri-notlar/types";
import { LOW_SAMPLE_THRESHOLD } from "@/lib/seri-notlar/helpers";

import styles from "./seri-notlar-kart-tab.module.css";

const AVG_KEYS = [
  "yellow_avg",
  "foul_avg",
  "red_avg",
  "yellow_home",
  "yellow_away",
] as const;

const THRESHOLD_KEYS = [
  "cards_o2.5",
  "cards_o3.5",
  "cards_o4.5",
  "team_cards_ge_1",
  "team_cards_ge_2",
  "ht_cards_rate",
  "h2_cards_rate",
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
}: {
  stat: SeriStatValue | null;
  tone: "grey" | "green";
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
      {available ? stat!.value : "—"}
    </span>
  );
}

function SectionRows({
  keys,
  homeBlock,
  awayBlock,
  t,
  chipTone,
}: {
  keys: readonly string[];
  homeBlock: SeriCategoryBlock | null;
  awayBlock: SeriCategoryBlock | null;
  t: (source: string) => string;
  chipTone: "grey" | "green";
}) {
  const rows = keys
    .map((key) => {
      const home = pickStat(homeBlock, key);
      const away = pickStat(awayBlock, key);
      const labelEn = home?.labelEn ?? away?.labelEn;
      if (!labelEn) return null;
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
            <Chip stat={row.home} tone={chipTone} />
            <Chip stat={row.away} tone={chipTone} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SeriNotlarKartTab({
  homeTeam,
  awayTeam,
  homeLogoUrl = null,
  awayLogoUrl = null,
  homeBlock,
  awayBlock,
  t,
}: Props) {
  const sampleN = Math.max(
    homeBlock?.meta.sampleSize ?? 0,
    awayBlock?.meta.sampleSize ?? 0,
  );
  const lowSample =
    sampleN > 0 && sampleN < LOW_SAMPLE_THRESHOLD
      ? true
      : Boolean(homeBlock?.meta.lowSample || awayBlock?.meta.lowSample);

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

        <section className={styles.section} aria-label={t("Card averages")}>
          <h4>{t("Card averages")}</h4>
          <SectionRows
            keys={AVG_KEYS}
            homeBlock={homeBlock}
            awayBlock={awayBlock}
            t={t}
            chipTone="grey"
          />
        </section>

        <section className={styles.section} aria-label={t("Card thresholds")}>
          <h4>{t("Card thresholds")}</h4>
          <SectionRows
            keys={THRESHOLD_KEYS}
            homeBlock={homeBlock}
            awayBlock={awayBlock}
            t={t}
            chipTone="green"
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
              "N under 5 — treat card rates carefully (small sample).",
            )}
          </p>
        </div>
      ) : null}
    </div>
  );
}
