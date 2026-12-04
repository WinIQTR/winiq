"use client";

import { useMemo } from "react";

import { useLanguage } from "@/components/language-provider";
import type { BetMarketGroup, BetMarketOption } from "@/lib/bet-market-catalog";
import { settleBetMarketOption } from "@/lib/bet-market-catalog";
import { probabilityTone } from "@/lib/probability-tone";

import styles from "./member-match-markets.module.css";

/** Preferred market order matching the top prediction-markets section. */
const PREFERRED_NUMBERS = [1, 2, 3, 4, 5, 8];

type MarketMeta = {
  short: string;
  blurbTr: string;
  blurbEn: string;
  icon: "trophy" | "shield" | "clock" | "split" | "goals" | "btts" | "generic";
};

/** Mockup v4 pills: Favori / Yüksek / Düşük only (no Orta). */
type OddsBadge = "favorite" | "high" | "low";

const MARKET_META: Record<string, MarketMeta> = {
  "Maç Sonucu": {
    short: "1X2",
    blurbTr: "Maç sonucu (90 dakika).",
    blurbEn: "Full-time result (90 minutes).",
    icon: "trophy",
  },
  "Match Result": {
    short: "1X2",
    blurbTr: "Maç sonucu (90 dakika).",
    blurbEn: "Full-time result (90 minutes).",
    icon: "trophy",
  },
  "Çifte Şans": {
    short: "Çifte Şans",
    blurbTr: "İki sonuçtan biri.",
    blurbEn: "Two outcomes covered.",
    icon: "shield",
  },
  "Double Chance": {
    short: "Double Chance",
    blurbTr: "İki sonuçtan biri.",
    blurbEn: "Two outcomes covered.",
    icon: "shield",
  },
  "İlk Yarı Sonucu": {
    short: "İlk Yarı",
    blurbTr: "İlk 45 dakika sonucu.",
    blurbEn: "First-half result.",
    icon: "clock",
  },
  "Half-Time Result": {
    short: "1st Half",
    blurbTr: "İlk 45 dakika sonucu.",
    blurbEn: "First-half result.",
    icon: "clock",
  },
  "İlk Yarı / Maç Sonucu": {
    short: "İlk Yarı/Maç Sonucu",
    blurbTr: "Devre ve maç sonucu.",
    blurbEn: "Half-time / full-time.",
    icon: "split",
  },
  "Half-Time / Full-Time": {
    short: "HT/FT",
    blurbTr: "Devre ve maç sonucu.",
    blurbEn: "Half-time / full-time.",
    icon: "split",
  },
  "Toplam Gol Alt / Üst": {
    short: "Toplam Gol Alt/Üst",
    blurbTr: "Toplam gol çizgileri.",
    blurbEn: "Total goals lines.",
    icon: "goals",
  },
  "Total Goals Over / Under": {
    short: "Over/Under",
    blurbTr: "Toplam gol çizgileri.",
    blurbEn: "Total goals lines.",
    icon: "goals",
  },
  "Karşılıklı Gol": {
    short: "BTTS",
    blurbTr: "Karşılıklı gol var / yok.",
    blurbEn: "Both teams to score.",
    icon: "btts",
  },
  "Both Teams to Score": {
    short: "BTTS",
    blurbTr: "Karşılıklı gol var / yok.",
    blurbEn: "Both teams to score.",
    icon: "btts",
  },
};

function metaFor(title: string): MarketMeta {
  return (
    MARKET_META[title] ?? {
      short: title,
      blurbTr: "Model seçimleri.",
      blurbEn: "Model selections.",
      icon: "generic",
    }
  );
}

function selectionLabel(selection: string): string {
  const parts = selection.split(/[•·]/);
  if (parts.length > 1) return parts.slice(1).join("·").trim() || selection;
  return selection;
}

function groupRows(group: BetMarketGroup) {
  const limit = group.number === 5 || group.number === 12 ? 6 : 5;
  return [...group.options].sort((a, b) => b.probability - a.probability).slice(0, limit);
}

function settlementLabel(
  value: ReturnType<typeof settleBetMarketOption>,
  t: (key: string) => string,
): string {
  if (value === "WON") return t("Won");
  if (value === "LOST") return t("Lost");
  if (value === "VOID") return t("Void");
  return t("No result data");
}

function oddsBadgeFor(
  group: BetMarketGroup,
  option: BetMarketOption,
  topKey: string | null,
): OddsBadge {
  // Mockup v4: 1X2 top pick → Favori (crown); high tone → Yüksek; else Düşük.
  if (group.number === 1 && topKey !== null && option.key === topKey) {
    return "favorite";
  }
  return probabilityTone(option.probability) === "high" ? "high" : "low";
}

function badgeLabel(badge: OddsBadge, t: (key: string) => string): string {
  if (badge === "favorite") return t("Favourite");
  if (badge === "high") return t("High");
  return t("Low");
}

function rowTone(badge: OddsBadge): "high" | "low" {
  return badge === "favorite" || badge === "high" ? "high" : "low";
}

function MarketIcon({ kind }: { kind: MarketMeta["icon"] }) {
  const common = {
    viewBox: "0 0 24 24",
    width: 18,
    height: 18,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (kind === "trophy") {
    return (
      <svg {...common}>
        <path d="M8 4h8v3a4 4 0 0 1-8 0V4Z" />
        <path d="M8 5H5.5a2.5 2.5 0 0 0 0 5H8" />
        <path d="M16 5h2.5a2.5 2.5 0 0 1 0 5H16" />
        <path d="M10 13h4v2a2 2 0 0 1-2 2h0a2 2 0 0 1-2-2v-2Z" />
        <path d="M9 20h6" />
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg {...common}>
        <path d="M12 3 19 6v5c0 5-3.2 8.2-7 9.5C8.2 19.2 5 16 5 11V6l7-3Z" />
        <path d="m9.5 12 1.8 1.8 3.7-3.8" />
      </svg>
    );
  }
  if (kind === "clock") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4.5L15 15" />
      </svg>
    );
  }
  if (kind === "split") {
    return (
      <svg {...common}>
        <path d="M4 7h16" />
        <path d="M4 17h16" />
        <path d="M12 7v10" />
        <circle cx="8" cy="7" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="16" cy="17" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (kind === "goals") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4v16" />
        <path d="M4.5 9.5h15" />
        <path d="M4.5 14.5h15" />
      </svg>
    );
  }
  if (kind === "btts") {
    return (
      <svg {...common}>
        <circle cx="9" cy="12" r="4.5" />
        <circle cx="15" cy="12" r="4.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="4" y="5" width="16" height="14" rx="2.5" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  );
}

function CrownIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="currentColor"
      aria-hidden
    >
      <path d="M2.2 12.2 1.4 5.8l3.3 2.2L8 3.4l3.3 4.6 3.3-2.2-.8 6.4H2.2Z" />
      <path d="M2.4 13.2h11.2v1.2H2.4z" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden
    >
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 7.2V11" strokeLinecap="round" />
      <circle cx="8" cy="5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function MemberMatchMarkets({
  groups,
  finalHomeScore = null,
  finalAwayScore = null,
}: {
  groups: BetMarketGroup[];
  finalHomeScore?: number | null;
  finalAwayScore?: number | null;
}) {
  const { t, locale } = useLanguage();
  const settled = finalHomeScore != null && finalAwayScore != null;

  const available = useMemo(() => {
    const open = groups.filter((group) => group.available && group.options.length > 0);
    const preferred = PREFERRED_NUMBERS.map((n) => open.find((g) => g.number === n)).filter(
      Boolean,
    ) as BetMarketGroup[];
    const rest = open.filter((g) => !PREFERRED_NUMBERS.includes(g.number));
    // Keep every surfaced market — preferred first, then the rest. Do not slice.
    return [...preferred, ...rest];
  }, [groups]);

  if (!available.length) return null;

  const modelProbHint = t("Model probability (%) and fair odds for this match.");

  return (
    <section
      id="match-prediction-markets"
      className={styles.wrap}
      aria-label={t("Match prediction markets")}
    >
      <header className={styles.head}>
        <div className={styles.headCopy}>
          <h2 className={styles.title}>{t("Match prediction markets")}</h2>
          <p className={styles.lead}>{modelProbHint}</p>
        </div>
        {settled ? (
          <div className={styles.legend} aria-label={t("Result legend")}>
            <span className={styles.legendWon}>{t("Won")}</span>
            <span className={styles.legendLost}>{t("Lost")}</span>
            <span className={styles.legendMissing}>{t("No result data")}</span>
          </div>
        ) : null}
      </header>

      <div
        className={styles.cols}
        data-settled={settled ? "true" : "false"}
        aria-hidden
      >
        <span>{t("Market")}</span>
        <span>{t("Selection")}</span>
        <span className={styles.colProb}>
          {t("Model probability")}
          <span className={styles.info} title={modelProbHint}>
            <InfoIcon />
          </span>
        </span>
        <span>{t("Odds")}</span>
        {settled ? <span>{t("Realized prediction")}</span> : null}
      </div>

      <div className={styles.groups}>
        {available.map((group) => {
          const meta = metaFor(group.title);
          const blurb = locale === "en" ? meta.blurbEn : meta.blurbTr;
          const rows = groupRows(group);
          const topKey =
            rows.reduce<BetMarketOption | null>(
              (best, option) =>
                !best || option.probability > best.probability ? option : best,
              null,
            )?.key ?? null;

          return (
            <article
              className={styles.group}
              key={group.number}
              data-settled={settled ? "true" : "false"}
            >
              <div className={styles.pazar}>
                <span className={styles.icon} data-icon={meta.icon}>
                  <MarketIcon kind={meta.icon} />
                </span>
                <div className={styles.pazarCopy}>
                  <h3>{meta.short}</h3>
                  <p>{blurb}</p>
                </div>
              </div>

              <ul className={styles.rows}>
                {rows.map((option) => {
                  const pct = Math.max(0, Math.min(100, option.probability));
                  const badge = oddsBadgeFor(group, option, topKey);
                  const tone = rowTone(badge);
                  const outcome = settled
                    ? settleBetMarketOption(option.key, finalHomeScore, finalAwayScore)
                    : null;
                  return (
                    <li key={option.key} data-badge={badge} data-tone={tone}>
                      <strong className={styles.pick}>
                        {selectionLabel(option.selection)}
                      </strong>
                      <span className={styles.prob} data-tone={tone}>
                        <span className={styles.bar} aria-hidden>
                          <i style={{ width: `${Math.max(4, pct)}%` }} />
                        </span>
                        <b className={styles.pct}>%{pct.toFixed(0)}</b>
                      </span>
                      <span className={styles.oddsCell}>
                        <span className={styles.odds}>{option.fairOdds.toFixed(2)}</span>
                        <span className={styles.badge} data-badge={badge}>
                          {badge === "favorite" ? <CrownIcon /> : null}
                          {badgeLabel(badge, t)}
                        </span>
                      </span>
                      {outcome ? (
                        <span className={styles.outcome} data-outcome={outcome}>
                          {settlementLabel(outcome, t)}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
