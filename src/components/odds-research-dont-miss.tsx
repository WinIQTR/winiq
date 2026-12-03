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
  return `${value.toFixed(1)}%`;
}

function formatHoldPct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(1)}%`;
}

function IconBall() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3.75 14.2 8.4l5.05.4-3.85 3.35 1.15 4.9L12 14.7l-4.55 2.35 1.15-4.9L4.75 8.8l5.05-.4L12 3.75Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconTrophy() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M8 5h8v3.2a4 4 0 0 1-8 0V5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M8 6.2H5.5A2.5 2.5 0 0 0 8 8.7M16 6.2h2.5A2.5 2.5 0 0 1 16 8.7" stroke="currentColor" strokeWidth="1.7" />
      <path d="M10 13.2h4M11 13.2v3.3h2v-3.3M9 19h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconTarget() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.6" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    </svg>
  );
}

function IconCoins() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <ellipse cx="10" cy="8" rx="5.5" ry="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4.5 8v4.2c0 1.8 2.5 3.2 5.5 3.2s5.5-1.4 5.5-3.2V8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M15.2 10.4c1.7.35 2.8 1.15 2.8 2.15 0 1.5-2.2 2.7-5 2.7-.7 0-1.35-.07-1.95-.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M18 12.55v2.65c0 1.5-2.2 2.7-5 2.7-.85 0-1.65-.1-2.3-.28" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconTrend() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 16.5 9.2 11l3.3 3.1L20 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.2 7.5H20V12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 8v4.4l2.8 1.7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 11v5M12 8h.01" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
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
    <section className={styles.dontMissSection} aria-label="WiniQ Kaçırma">
      <div className={styles.dontMissBrandRow}>
        <div className={styles.dontMissBrand}>
          <span className={styles.dontMissBrandWin}>WiniQ</span>
          <span className={styles.dontMissBrandDivider} aria-hidden="true" />
          <span className={styles.dontMissBrandTitle}>Kaçırma</span>
        </div>
        <p className={styles.dontMissSub}>
          Ciddi oran sapması (≥ {formatAbsPct(thresholdPct)} fark). Tutma olasılığı piyasa /
          implied (bahisçi marjına göre normalize); tahmin modeli değildir. Kâr garantisi yok.
        </p>
        <aside className={styles.dontMissWarning} role="note">
          <IconInfo />
          <span>
            <strong>Not:</strong> Bu, piyasa oranlarından sapma tespitidir; tahmin, öneri veya
            kâr garantisi değildir.
          </span>
        </aside>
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
          const marketSelection = `${row.marketName}${lineSuffix} – ${row.selectionName}`;
          const bestOddsLabel = row.bestBookmakerName
            ? `${formatOdds(row.bestOdds)} • ${row.bestBookmakerName}`
            : formatOdds(row.bestOdds);

          return (
            <article
              key={`${row.matchId}|${row.marketKey}|${row.selectionKey}|${row.line ?? "n"}`}
              className={styles.dontMissCard}
            >
              <div className={styles.dontMissColMatch}>
                <div className={styles.dontMissBadgeRow}>
                  <span className={styles.dontMissBadge}>KAÇIRMA</span>
                  <span className={styles.dontMissBadgeMuted}>Ciddi oran sapması</span>
                </div>
                <div className={styles.dontMissMatchLine}>
                  <span className={styles.dontMissGlyph}>
                    <IconBall />
                  </span>
                  {href ? (
                    <Link href={href} className={styles.dontMissMatchLink}>
                      {matchLabel}
                    </Link>
                  ) : (
                    <strong className={styles.dontMissMatchLink}>{matchLabel}</strong>
                  )}
                </div>
                <div className={styles.dontMissMetaLine}>
                  <span className={styles.dontMissGlyph}>
                    <IconTrophy />
                  </span>
                  <span className={styles.dontMissMeta}>
                    {row.leagueName} · {formatKickoff(row.kickoffAt)}
                  </span>
                </div>
              </div>

              <div className={styles.dontMissCol}>
                <span className={styles.dontMissColIcon}>
                  <IconTarget />
                </span>
                <span className={styles.dontMissStatLabel}>Market / Seçim</span>
                <strong className={styles.dontMissColValue}>{marketSelection}</strong>
              </div>

              <div className={styles.dontMissCol}>
                <span className={styles.dontMissColIcon}>
                  <IconCoins />
                </span>
                <span className={styles.dontMissStatLabel}>En İyi Oran (Bahisçi)</span>
                <strong className={styles.dontMissColValue}>{bestOddsLabel}</strong>
              </div>

              <div className={`${styles.dontMissCol} ${styles.dontMissDiffBox}`}>
                <span className={styles.dontMissColIcon}>
                  <IconTrend />
                </span>
                <span className={styles.dontMissStatLabel}>% Fark</span>
                <strong className={styles.dontMissStatValue}>
                  {formatAbsPct(deviationAbsPct)}
                </strong>
              </div>

              <div className={styles.dontMissCol}>
                <span className={styles.dontMissColIcon}>
                  <IconClock />
                </span>
                <span className={styles.dontMissStatLabel}>
                  Tutma Olasılığı (Piyasa / Implied)
                </span>
                <strong className={styles.dontMissStatValue}>
                  {formatHoldPct(tutmaOlasiligiPct)}
                </strong>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
