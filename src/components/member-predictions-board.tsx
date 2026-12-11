"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useLanguage } from "@/components/language-provider";
import { MarketLineMoveBlock } from "@/components/market-line-move";
import { MemberProphitFilters } from "@/components/member-prophit-filters";
import { MemberProphitWhy } from "@/components/member-prophit-why";
import {
  marketLineMoveKey,
  type MarketLineMove,
} from "@/lib/market-line-move-shared";
import {
  formatMatchScore,
  matchStatusLabel,
  type MatchLiveBoard,
} from "@/lib/match-live-board-shared";
import {
  readFavoriteMatchIds,
  readPreferredLeagueApiId,
  toggleFavoriteMatchId,
  writePreferredLeagueApiId,
} from "@/lib/member-local-prefs";
import {
  getPredictionLabel,
  getUiConfidence,
  type DashboardPrediction,
} from "@/lib/prediction-dashboard-shared";
import { TeamStreakFacts } from "@/components/team-streak-facts";
import { buildMatchCardInsight, localizePickText } from "@/lib/member-match-insight";
import type { StreakFact } from "@/lib/team-streak-facts-shared";
import { type MembershipPlanName } from "@/lib/membership-access";
import { LOCK_HINT } from "@/lib/membership-lock-copy";
import {
  buildPredictionWhyDrivers,
  DEFAULT_PROPHIT_FILTER,
  isMatchResultMarket,
  outcomeForMarketMode,
  passesProphitFilter,
  type ProphitFilterState,
} from "@/modules/prophit-filters";

import styles from "./member-predictions-board.module.css";

const TZ = "Europe/Istanbul";
const PAGE_SIZE = 6;

type ConfidenceFilter = "ALL" | "HIGH" | "MED" | "LOW";

type DraftFilters = {
  date: string;
  league: string;
  market: string;
  confidence: ConfidenceFilter;
};

type PerformanceBand = {
  rate: number | null;
  samples: number;
  wins: number;
  losses: number;
};

export type MemberHomePerformance = {
  strong: PerformanceBand;
  medium: PerformanceBand;
  weak: PerformanceBand;
};

function asDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value);
}

function dateKey(value: Date | string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(asDate(value));
}

function todayKey(now = new Date()) {
  return dateKey(now);
}

type BoardPick = {
  key: string;
  market: string;
  selection: string;
  probability: number;
  fairOdds: number | null;
};

/** Markets available on a match — topPicks + supported popular summary (same sources as Special List). */
function collectMatchMarkets(prediction: DashboardPrediction): string[] {
  const names = new Set<string>();
  for (const pick of prediction.topPicks ?? []) {
    if (pick.market) names.add(pick.market);
  }
  for (const row of prediction.popularMarketsSummary ?? []) {
    if (row.supported === false || !row.market) continue;
    names.add(row.market);
  }
  return [...names].sort((a, b) => a.localeCompare(b, "en"));
}

function resolvePrimaryPick(
  prediction: DashboardPrediction,
  preferredMarket?: string,
): BoardPick | null {
  const preferred =
    preferredMarket && preferredMarket !== "ALL" ? preferredMarket : null;

  if (preferred) {
    const fromTop = (prediction.topPicks ?? []).find((pick) => pick.market === preferred);
    if (fromTop) {
      return {
        key: fromTop.key,
        market: fromTop.market,
        selection: fromTop.selection,
        probability: fromTop.probability,
        fairOdds: fromTop.fairOdds,
      };
    }
    const fromPopular = (prediction.popularMarketsSummary ?? []).find(
      (row) =>
        row.supported !== false &&
        row.market === preferred &&
        typeof row.probability === "number" &&
        !!row.selection,
    );
    if (fromPopular?.market && fromPopular.selection && fromPopular.probability != null) {
      return {
        key: "",
        market: fromPopular.market,
        selection: fromPopular.selection,
        probability: fromPopular.probability,
        fairOdds: fromPopular.fairOdds ?? null,
      };
    }
  }

  const top = prediction.topPicks[0];
  if (top) {
    return {
      key: top.key,
      market: top.market,
      selection: top.selection,
      probability: top.probability,
      fairOdds: top.fairOdds,
    };
  }
  return null;
}

function fairOdds(prediction: DashboardPrediction, preferredMarket?: string) {
  const pick = resolvePrimaryPick(prediction, preferredMarket);
  if (pick?.fairOdds && pick.fairOdds > 0) return pick.fairOdds;
  if (pick && pick.probability > 0) return 100 / pick.probability;
  return prediction.predictedProbability > 0 ? 100 / prediction.predictedProbability : 0;
}

function pickProbability(prediction: DashboardPrediction, preferredMarket?: string) {
  return (
    resolvePrimaryPick(prediction, preferredMarket)?.probability ?? prediction.predictedProbability
  );
}

function confidenceMeta(score: number) {
  const filled = Math.min(5, Math.max(1, Math.round(score / 20)));
  const level = getUiConfidence(score);
  if (level === "Very High" || level === "High") {
    return { label: "High", kind: "high" as const, filled: Math.max(filled, 4) };
  }
  if (level === "Medium") {
    return {
      label: score >= 55 ? "Medium-High" : "Medium",
      kind: "med" as const,
      filled: Math.max(filled, 3),
    };
  }
  return { label: "Low", kind: "low" as const, filled };
}

function marketLabelKey(marketRaw: string) {
  if (/total\s*goals/i.test(marketRaw)) return "Total Goals";
  if (/match\s*result|1x2|full\s*time/i.test(marketRaw)) return "Match result";
  if (/both\s*teams\s*to\s*score|karşılıklı/i.test(marketRaw)) return "Both Teams To Score";
  if (/double\s*chance|çifte\s*şans/i.test(marketRaw)) return "Double Chance";
  if (/draw\s*no\s*bet|beraberlikte\s*(iade|bahis\s*yok)/i.test(marketRaw)) return "Draw No Bet";
  if (/asian\s*handicap|handikap/i.test(marketRaw)) return "Asian Handicap";
  if (/win\s*to\s*nil|gol\s*yemez/i.test(marketRaw)) return "Win To Nil";
  if (/correct\s*score|kesin\s*skor/i.test(marketRaw)) return "Correct Score";
  return marketRaw;
}

function pickChip(
  prediction: DashboardPrediction,
  locale: "en" | "tr",
  t: (source: string) => string,
  preferredMarket?: string,
) {
  const top = resolvePrimaryPick(prediction, preferredMarket);
  if (top) {
    const marketKey = marketLabelKey(top.market || "Match result");
    const translated = t(marketKey);
    return {
      market: localizePickText(
        translated !== marketKey ? translated : top.market || marketKey,
        locale,
        t,
      ),
      tip: localizePickText(top.selection || getPredictionLabel(prediction), locale, t),
    };
  }
  if (prediction.predictedOutcome === "HOME") {
    return { market: t("Match result"), tip: `1 (${prediction.homeTeam})` };
  }
  if (prediction.predictedOutcome === "AWAY") {
    return { market: t("Match result"), tip: `2 (${prediction.awayTeam})` };
  }
  return { market: t("Match result"), tip: "X" };
}


function leagueFlagCode(leagueName: string) {
  const name = leagueName.toLowerCase();
  if (name.includes("premier") || name.includes("england") || name.includes("efl")) return "EN";
  if (name.includes("bundesliga") || name.includes("germany")) return "DE";
  if (name.includes("serie a") || name.includes("italy")) return "IT";
  if (name.includes("laliga") || name.includes("la liga") || name.includes("spain")) return "ES";
  if (name.includes("ligue") || name.includes("france")) return "FR";
  if (name.includes("süper") || name.includes("super lig") || name.includes("turkey")) return "TR";
  if (name.includes("eredivisie") || name.includes("netherlands")) return "NL";
  if (name.includes("champions") || name.includes("europa") || name.includes("uefa")) return "EU";
  return leagueName.slice(0, 2).toUpperCase();
}

function isFinished(prediction: DashboardPrediction) {
  return (
    prediction.settlementStatus === "WON" ||
    prediction.settlementStatus === "LOST" ||
    prediction.settlementStatus === "VOID" ||
    (prediction.finalHomeScore != null && prediction.finalAwayScore != null)
  );
}

function isUpcoming(prediction: DashboardPrediction, now: Date) {
  return asDate(prediction.kickoffAt).getTime() >= now.getTime() && !isFinished(prediction);
}

function isListed(
  prediction: DashboardPrediction,
  now: Date,
  board?: MatchLiveBoard | null,
) {
  if (board?.status === "LIVE") return true;
  if (board?.status === "FINISHED" && dateKey(prediction.kickoffAt) === todayKey(now)) {
    return board.homeScore != null && board.awayScore != null;
  }
  return isUpcoming(prediction, now);
}

function TeamLogo({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  if (src) {
    return (
      <Image
        className={styles.logo}
        src={src}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span className={styles.logoFall} style={{ width: size, height: size, flexBasis: size }}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function IconCal() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 3.5V7M16 3.5V7M3.5 10h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconClock({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconChart() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 19V9M12 19V5M19 19v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconFilter() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconHome() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
function IconTrophy() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M7 6H4.5A2.5 2.5 0 0 0 7 10.5M17 6h2.5A2.5 2.5 0 0 1 17 10.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function MemberPredictionsBoard({
  predictions,
  plan,
  matchPathPrefix = "/member/matches",
  matchQuery = "",
  plansHref = "/member/plans",
  couponsHref = "/member/coupons",
  selectedDate,
  updatedAtIso,
  performance,
  lineMoves = {},
  liveBoards = {},
}: {
  predictions: DashboardPrediction[];
  plan: MembershipPlanName;
  matchPathPrefix?: string;
  matchQuery?: string;
  plansHref?: string;
  couponsHref?: string;
  selectedDate?: string;
  updatedAtIso?: string;
  performance?: MemberHomePerformance;
  lineMoves?: Record<string, MarketLineMove>;
  liveBoards?: Record<number, MatchLiveBoard>;
}) {
  const { t, locale } = useLanguage();
  const matchHref = (matchId: number) => `${matchPathPrefix}/${matchId}${matchQuery}`;
  const now = useMemo(() => new Date(), []);
  const showOdds = true;
  const today = todayKey(now);
  const lang = locale === "tr" ? "tr-TR" : "en-GB";
  const uiLocale = locale === "en" ? "en" : "tr";

  const initialDate = selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : today;
  const emptyDraft: DraftFilters = {
    date: initialDate,
    league: "ALL",
    market: "ALL",
    confidence: "ALL",
  };

  const [draft, setDraft] = useState<DraftFilters>(emptyDraft);
  const [applied, setApplied] = useState<DraftFilters>(emptyDraft);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [kickWindow, setKickWindow] = useState<"all" | "2h" | "30m">("all");
  /** Default: model probability high → low; toggle off for kickoff order. */
  const [sortByPct, setSortByPct] = useState(true);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [prophitFilter, setProphitFilter] =
    useState<ProphitFilterState>(DEFAULT_PROPHIT_FILTER);

  useEffect(() => {
    setFavoriteIds(readFavoriteMatchIds());
    const preferred = readPreferredLeagueApiId();
    if (preferred) {
      setDraft((prev) => (prev.league === "ALL" ? { ...prev, league: preferred } : prev));
      setApplied((prev) => (prev.league === "ALL" ? { ...prev, league: preferred } : prev));
    }
  }, []);

  const formatLongDate = (key: string) =>
    new Intl.DateTimeFormat(lang, {
      timeZone: TZ,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(`${key}T12:00:00`));

  const formatKickLabel = (value: Date | string) => {
    const d = asDate(value);
    const key = dateKey(d);
    const time = new Intl.DateTimeFormat(lang, {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
    if (key === today) return `${t("Today")} ${time}`;
    const day = new Intl.DateTimeFormat(lang, {
      timeZone: TZ,
      day: "numeric",
      month: "short",
    }).format(d);
    return `${day} ${time}`;
  };

  const formatUpdate = (iso?: string) => {
    if (!iso) return t("Not refreshed yet");
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return t("Not refreshed yet");
    return new Intl.DateTimeFormat(lang, {
      timeZone: TZ,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  };

  const upcoming = useMemo(
    () =>
      predictions
        .filter((item) => isListed(item, now, liveBoards[item.matchId]))
        .sort((a, b) => {
          const aLive = liveBoards[a.matchId]?.status === "LIVE" ? 0 : 1;
          const bLive = liveBoards[b.matchId]?.status === "LIVE" ? 0 : 1;
          if (aLive !== bLive) return aLive - bLive;
          return asDate(a.kickoffAt).getTime() - asDate(b.kickoffAt).getTime();
        }),
    [predictions, now, liveBoards],
  );

  const liveCount = useMemo(
    () => upcoming.filter((item) => liveBoards[item.matchId]?.status === "LIVE").length,
    [upcoming, liveBoards],
  );

  const todayMatches = useMemo(
    () => upcoming.filter((item) => dateKey(item.kickoffAt) === today),
    [upcoming, today],
  );

  const publishedToday = useMemo(
    () => todayMatches.filter((item) => item.confidenceScore >= 50 || item.topPicks.length > 0),
    [todayMatches],
  );

  const leagues = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of upcoming) map.set(item.leagueApiId, item.leagueName);
    return [...map.entries()]
      .map(([apiId, name]) => ({ apiId, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [upcoming]);

  const markets = useMemo(() => {
    const names = new Set<string>();
    for (const item of upcoming) {
      for (const market of collectMatchMarkets(item)) names.add(market);
    }
    return [...names].sort((a, b) => a.localeCompare(b, "en"));
  }, [upcoming]);

  const dateOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const item of upcoming) keys.add(dateKey(item.kickoffAt));
    if (!keys.has(today)) keys.add(today);
    return [...keys].sort();
  }, [upcoming, today]);

  const filtered = useMemo(() => {
    const rows = upcoming.filter((item) => {
      if (favoritesOnly && !favoriteIds.includes(item.matchId)) return false;
      if (applied.date !== "ALL" && dateKey(item.kickoffAt) !== applied.date) {
        // Keep LIVE matches visible even if kickoff day drifted past the filter day.
        if (liveBoards[item.matchId]?.status !== "LIVE") return false;
      }
      if (applied.league !== "ALL" && String(item.leagueApiId) !== applied.league) return false;
      if (applied.market !== "ALL" && !collectMatchMarkets(item).includes(applied.market)) {
        return false;
      }
      if (applied.confidence === "HIGH" && item.confidenceScore < 60) return false;
      if (applied.confidence === "MED" && (item.confidenceScore < 40 || item.confidenceScore >= 60)) {
        return false;
      }
      if (applied.confidence === "LOW" && item.confidenceScore >= 40) return false;
      if (kickWindow !== "all") {
        if (liveBoards[item.matchId]?.status === "LIVE") return true;
        const ms = asDate(item.kickoffAt).getTime() - now.getTime();
        const limit = kickWindow === "2h" ? 2 * 60 * 60 * 1000 : 30 * 60 * 1000;
        if (ms < 0 || ms > limit) return false;
      }

      const primary = resolvePrimaryPick(item, applied.market);
      const odds = fairOdds(item, applied.market);
      let probability = pickProbability(item, applied.market);
      let outcomeSelection = primary?.selection ?? null;
      if (
        prophitFilter.marketMode === "double_chance" &&
        isMatchResultMarket(primary?.market ?? "Match result")
      ) {
        const mapped = outcomeForMarketMode(outcomeSelection, "double_chance", {
          home: item.homeProbability,
          draw: item.drawProbability,
          away: item.awayProbability,
        });
        outcomeSelection = mapped.selection;
        if (mapped.probability != null) probability = mapped.probability;
      }
      if (
        !passesProphitFilter(
          {
            odds: odds > 0 ? odds : null,
            probability,
            outcome: null,
          },
          prophitFilter,
        )
      ) {
        return false;
      }
      return true;
    });

    if (!sortByPct) return rows;
    return rows
      .slice()
      .sort(
        (a, b) =>
          pickProbability(b, applied.market) - pickProbability(a, applied.market),
      );
  }, [
    upcoming,
    applied,
    kickWindow,
    now,
    liveBoards,
    favoritesOnly,
    favoriteIds,
    sortByPct,
    prophitFilter,
  ]);

  const groupedPageItems = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
    const groups = new Map<string, DashboardPrediction[]>();
    for (const item of pageItems) {
      const key = `${item.leagueApiId}:${item.leagueName}`;
      const bucket = groups.get(key) ?? [];
      bucket.push(item);
      groups.set(key, bucket);
    }
    return {
      totalPages,
      safePage,
      pageItems,
      groups: [...groups.entries()].map(([key, items]) => ({
        key,
        leagueName: items[0]?.leagueName ?? key,
        items,
      })),
    };
  }, [filtered, page]);

  const { totalPages, safePage, pageItems, groups: leagueGroups } = groupedPageItems;

  const couponLegs = useMemo(() => {
    const pool = (todayMatches.length ? todayMatches : upcoming)
      .filter((item) => item.confidenceScore >= 55)
      .sort((a, b) => b.confidenceScore - a.confidenceScore);
    const picked: DashboardPrediction[] = [];
    for (const item of pool) {
      if (picked.length >= 3) break;
      if (picked.some((row) => row.matchId === item.matchId)) continue;
      picked.push(item);
    }
    return picked;
  }, [todayMatches, upcoming]);

  const couponOdds = couponLegs.reduce((acc, item) => {
    const odds = fairOdds(item, applied.market);
    return odds > 0 ? acc * odds : acc;
  }, 1);

  const hasDraftDiff =
    draft.date !== applied.date ||
    draft.league !== applied.league ||
    draft.market !== applied.market ||
    draft.confidence !== applied.confidence;

  const hasActiveFilters =
    applied.date !== today ||
    applied.league !== "ALL" ||
    applied.market !== "ALL" ||
    applied.confidence !== "ALL";

  const applyFilters = () => {
    setApplied(draft);
    writePreferredLeagueApiId(draft.league === "ALL" ? null : draft.league);
    setPage(1);
    setFiltersOpen(false);
  };

  const clearFilters = () => {
    const next = {
      date: today,
      league: "ALL",
      market: "ALL",
      confidence: "ALL" as const,
    };
    setDraft(next);
    setApplied(next);
    writePreferredLeagueApiId(null);
    setPage(1);
  };

  const toggleFavorite = (matchId: number) => {
    setFavoriteIds(toggleFavoriteMatchId(matchId));
  };

  const evaluatedSamples =
    (performance?.strong.samples ?? 0) +
    (performance?.medium.samples ?? 0) +
    (performance?.weak.samples ?? 0);
  const evaluatedWins =
    (performance?.strong.wins ?? 0) + (performance?.medium.wins ?? 0) + (performance?.weak.wins ?? 0);
  const hitRate = evaluatedSamples ? (evaluatedWins / evaluatedSamples) * 100 : null;

  return (
    <div className={styles.board}>
      <section className={styles.hero} aria-labelledby="member-home-title">
        <div className={styles.heroCopy}>
          <div className={styles.titleRow}>
            <span className={styles.calIcon}>
              <IconCal />
            </span>
            <h1 id="member-home-title">{t("Today's Predictions")}</h1>
          </div>
          <p className={styles.heroDate}>{formatLongDate(today)}</p>
        </div>
      </section>

      <section className={styles.statsRow} aria-label={t("Quick stats")}>
        <article className={styles.statCard}>
          <span className={styles.statIcon}>
            <IconCal />
          </span>
          <div>
            <small>{t("Today")}</small>
            <strong>
              {publishedToday.length || todayMatches.length} {t("matches")}
            </strong>
          </div>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statIcon}>
            <IconClock />
          </span>
          <div>
            <small>{t("Last update")}</small>
            <strong>{formatUpdate(updatedAtIso)}</strong>
          </div>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statIcon}>
            <IconTrophy />
          </span>
          <div>
            <small>{t("Live")}</small>
            <strong>
              {liveCount > 0 ? `${liveCount} ${t("matches")}` : t("No live scores now")}
            </strong>
          </div>
        </article>
      </section>

      <div className={styles.windowRow} role="toolbar" aria-label={t("Kickoff window")}>
        {(
          [
            ["all", t("All kickoffs")],
            ["2h", t("Next 2 hours")],
            ["30m", t("Within 30 minutes")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={styles.windowChip}
            data-active={kickWindow === key}
            onClick={() => {
              setKickWindow(key);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className={styles.windowChip}
          data-active={sortByPct}
          onClick={() => {
            setSortByPct((value) => !value);
            setPage(1);
          }}
        >
          {t("Sort by probability")}
        </button>
        <button
          type="button"
          className={styles.windowChip}
          data-active={favoritesOnly}
          onClick={() => {
            setFavoritesOnly((value) => !value);
            setPage(1);
          }}
        >
          {t("Favorites")}
        </button>
      </div>

      <div className={styles.layout}>
        <div className={styles.mainCol}>
          <MemberProphitFilters
            value={prophitFilter}
            onChange={(next) => {
              setProphitFilter(next);
              setPage(1);
            }}
            idPrefix="member-predictions-prophit"
          />

          <section
            className={styles.filters}
            data-open={filtersOpen ? "true" : "false"}
            aria-label={t("Prediction filters")}
          >
            <label className={styles.field} data-keep="true">
              <span>{t("Date")}</span>
              <select
                value={draft.date}
                onChange={(event) => setDraft((prev) => ({ ...prev, date: event.target.value }))}
              >
                <option value="ALL">{t("All dates")}</option>
                {dateOptions.map((key) => (
                  <option key={key} value={key}>
                    {key === today ? `${t("Today")} (${formatLongDate(key)})` : formatLongDate(key)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={styles.mobileFilterToggle}
              aria-expanded={filtersOpen}
              aria-label={t("Filters")}
              onClick={() => setFiltersOpen((value) => !value)}
            >
              <IconFilter />
            </button>
            <label className={styles.field}>
              <span>{t("League")}</span>
              <select
                value={draft.league}
                onChange={(event) => setDraft((prev) => ({ ...prev, league: event.target.value }))}
              >
                <option value="ALL">{t("All Leagues")}</option>
                {leagues.map((item) => (
                  <option key={item.apiId} value={String(item.apiId)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>{t("Market")}</span>
              <select
                value={draft.market}
                onChange={(event) => setDraft((prev) => ({ ...prev, market: event.target.value }))}
              >
                <option value="ALL">{t("All markets")}</option>
                {markets.map((market) => (
                  <option key={market} value={market}>
                    {localizePickText(market, locale, t)}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>{t("Confidence Score")}</span>
              <select
                value={draft.confidence}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    confidence: event.target.value as ConfidenceFilter,
                  }))
                }
              >
                <option value="ALL">{t("All")}</option>
                <option value="HIGH">{t("High")}</option>
                <option value="MED">{t("Medium")}</option>
                <option value="LOW">{t("Low")}</option>
              </select>
            </label>
            <button
              type="button"
              className={styles.clearBtn}
              disabled={!hasActiveFilters && !hasDraftDiff}
              onClick={clearFilters}
            >
              {t("Clear filters")}
            </button>
            <button type="button" className={styles.applyBtn} onClick={applyFilters}>
              <IconSearch />
              {t("Filter")}
            </button>
          </section>

          <div className={styles.list}>
            {pageItems.length ? (
              leagueGroups.map((group) => (
                <section className={styles.leagueGroup} key={group.key} aria-label={group.leagueName}>
                  <header className={styles.leagueGroupHead}>
                    <span className={styles.leagueFlag}>{leagueFlagCode(group.leagueName)}</span>
                    <strong>{group.leagueName}</strong>
                    <small>
                      {group.items.length} {t("matches")}
                    </small>
                  </header>
                  {group.items.map((item) => {
                    const conf = confidenceMeta(item.confidenceScore);
                    const primaryPick = resolvePrimaryPick(item, applied.market);
                    const odds = fairOdds(item, applied.market);
                    let probability = pickProbability(item, applied.market);
                    const chip = pickChip(item, locale, t, applied.market);
                    if (
                      prophitFilter.marketMode === "double_chance" &&
                      (isMatchResultMarket(chip.market) ||
                        isMatchResultMarket(primaryPick?.market))
                    ) {
                      const mapped = outcomeForMarketMode(
                        primaryPick?.selection ?? chip.tip,
                        "double_chance",
                        {
                          home: item.homeProbability,
                          draw: item.drawProbability,
                          away: item.awayProbability,
                        },
                      );
                      chip.market = t("Double Chance");
                      chip.tip = mapped.selection;
                      if (mapped.probability != null) probability = mapped.probability;
                    }
                    const insight = buildMatchCardInsight(item, t, locale);
                    const whyDrivers = buildPredictionWhyDrivers(item, 3);
                    const board = liveBoards[item.matchId];
                    const score = formatMatchScore(board);
                    const status = matchStatusLabel(board, uiLocale);
                    const isFav = favoriteIds.includes(item.matchId);
                    const lineMove =
                      showOdds && primaryPick?.key
                        ? lineMoves[marketLineMoveKey(item.matchId, primaryPick.key)]
                        : null;
                    return (
                      <article
                        className={`${styles.card}${item.deepCompare?.active ? ` ${styles.cardDeep}` : ""}`}
                        key={item.matchId}
                        data-status={board?.status}
                        data-deep={item.deepCompare?.active ? "true" : undefined}
                      >
                        <div className={styles.cardHead}>
                          <div className={styles.league}>
                            <span className={styles.leagueFlag}>{leagueFlagCode(item.leagueName)}</span>
                            <span className={styles.leagueName}>{item.leagueName}</span>
                            {item.deepCompare?.active ? (
                              <span
                                className={styles.deepBadge}
                                title={item.deepCompare.summaryEn}
                              >
                                {t("Deep compare")}
                              </span>
                            ) : null}
                          </div>
                          <div className={styles.headActions}>
                            <span className={styles.headMetaSep} aria-hidden="true" />
                            {status || score ? (
                              <span
                                className={styles.liveBadge}
                                data-status={board?.status ?? "SCHEDULED"}
                              >
                                {status ? <em>{status}</em> : null}
                                {score ? <strong>{score}</strong> : null}
                              </span>
                            ) : (
                              <time
                                className={styles.kick}
                                dateTime={asDate(item.kickoffAt).toISOString()}
                              >
                                <IconClock size={14} />
                                {formatKickLabel(item.kickoffAt)}
                              </time>
                            )}
                            <button
                              type="button"
                              className={styles.favBtn}
                              data-on={isFav ? "true" : "false"}
                              aria-pressed={isFav}
                              aria-label={
                                isFav ? t("Remove from favorites") : t("Add to favorites")
                              }
                              onClick={() => toggleFavorite(item.matchId)}
                            >
                              {isFav ? "★" : "☆"}
                            </button>
                          </div>
                        </div>

                        <div className={styles.cardBody}>
                          <div className={styles.matchup}>
                            <div className={styles.team}>
                              <TeamLogo src={item.homeTeamLogo} name={item.homeTeam} />
                              <strong>{item.homeTeam}</strong>
                            </div>
                            <span className={styles.versus} data-score={score ? "true" : "false"}>
                              {score ? score : "VS"}
                            </span>
                            <div className={styles.team}>
                              <TeamLogo src={item.awayTeamLogo} name={item.awayTeam} />
                              <strong>{item.awayTeam}</strong>
                            </div>
                          </div>

                          <div className={styles.pickBlock}>
                            <span className={styles.pickBlockLabel}>{t("Prediction (market)")}</span>
                            <span className={styles.pickMarket}>{chip.market}</span>
                            <span className={styles.pickSelection}>{chip.tip}</span>
                          </div>

                          <MemberProphitWhy drivers={whyDrivers} />

                          <div className={styles.metricRowCompact}>
                            <div className={styles.metric}>
                              <span>{t("Model probability")}</span>
                              {showOdds ? (
                                <strong className={styles.probValue}>
                                  %{probability.toFixed(0)}
                                </strong>
                              ) : (
                                <span className={styles.lock}>—</span>
                              )}
                            </div>
                            <div className={styles.metric}>
                              <span>{t("Odds (decimal)")}</span>
                              {showOdds ? (
                                <strong className={styles.oddsValue}>
                                  {odds > 0 ? odds.toFixed(2) : "—"}
                                </strong>
                              ) : (
                                <span className={styles.lock}>
                                  <Link href={plansHref}>{t(LOCK_HINT.modelOdds)}</Link>
                                </span>
                              )}
                            </div>
                            <div className={styles.metric}>
                              <span>{t("Confidence")}</span>
                              <span
                                className={`${styles.confPill} ${
                                  conf.kind === "high"
                                    ? styles.confHigh
                                    : conf.kind === "med"
                                      ? styles.confMed
                                      : styles.confLow
                                }`}
                              >
                                {t(conf.label)}
                              </span>
                            </div>
                          </div>

                          <div className={styles.lineCol}>
                            <MarketLineMoveBlock locked={!showOdds} move={lineMove} />
                          </div>
                        </div>

                        <div className={styles.cardFoot}>
                          {item.streakFacts?.length || item.streakFactsInsufficient ? (
                            <TeamStreakFacts
                              variant="strip"
                              facts={(item.streakFacts ?? []) as StreakFact[]}
                              insufficient={Boolean(
                                item.streakFactsInsufficient &&
                                  !(item.streakFacts && item.streakFacts.length),
                              )}
                              updatedAt={item.streakFactsUpdatedAt}
                              locale={locale === "en" ? "en" : "tr"}
                              t={t}
                            />
                          ) : insight ? (
                            <p className={styles.analysis}>
                              <IconChart />
                              <span className={styles.analysisLabel}>{t("Recent form notes")}</span>
                              <span className={styles.analysisSep} aria-hidden="true" />
                              <span>{insight}</span>
                            </p>
                          ) : (
                            <span className={styles.footGrow} aria-hidden="true" />
                          )}
                          <Link className={styles.analysisLink} href={matchHref(item.matchId)}>
                            {t("View match analysis")} →
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </section>
              ))
            ) : (
              <div className={styles.empty}>{t("No matches match these filters.")}</div>
            )}
          </div>

          <footer className={styles.pager}>
            <span>
              {filtered.length
                ? `${Math.min(PAGE_SIZE, filtered.length - (safePage - 1) * PAGE_SIZE)} / ${filtered.length} ${t("matches")}`
                : t("No results.")}
            </span>
            {totalPages > 1 ? (
              <div className={styles.pages}>
                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={safePage <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  aria-label={t("Previous page")}
                >
                  ‹
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1)
                  .filter((value) => value === 1 || value === totalPages || Math.abs(value - safePage) <= 1)
                  .reduce<number[]>((acc, value, index, arr) => {
                    if (index > 0 && value - arr[index - 1]! > 1) acc.push(-value);
                    acc.push(value);
                    return acc;
                  }, [])
                  .map((value) =>
                    value < 0 ? (
                      <span key={`gap-${value}`}>…</span>
                    ) : (
                      <button
                        type="button"
                        key={value}
                        className={value === safePage ? styles.pageActive : styles.pageBtn}
                        onClick={() => setPage(value)}
                      >
                        {value}
                      </button>
                    ),
                  )}
                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  aria-label={t("Next page")}
                >
                  ›
                </button>
              </div>
            ) : null}
          </footer>

          {performance ? (
            <p className={styles.resultsLinkRow}>
              <Link href="/member/results">
                {t("View results")}
                {hitRate != null ? ` · %${hitRate.toFixed(0)}` : ""} →
              </Link>
            </p>
          ) : null}
        </div>

        <aside className={styles.sideCol}>
          <section className={`${styles.sideCard} ${styles.sideCoupon}`}>
            <h2>{t("Today's coupon suggestion")}</h2>
            {couponLegs.length ? (
              <>
                <div className={styles.couponLegs}>
                  {couponLegs.map((leg) => (
                    <div className={styles.couponLeg} key={leg.matchId}>
                      <TeamLogo src={leg.homeTeamLogo} name={leg.homeTeam} size={24} />
                      <div className={styles.couponLegCopy}>
                        <strong title={`${leg.homeTeam} – ${leg.awayTeam}`}>
                          {leg.homeTeam} – {leg.awayTeam}
                        </strong>
                        <small title={localizePickText(getPredictionLabel(leg), locale, t)}>
                          {localizePickText(getPredictionLabel(leg), locale, t)}
                        </small>
                      </div>
                      <span className={styles.couponLegOdds}>
                        {showOdds && fairOdds(leg) > 0 ? fairOdds(leg).toFixed(2) : "—"}
                      </span>
                    </div>
                  ))}
                </div>
                <div className={styles.couponTotal}>
                  <span>{t("Combined odds")}</span>
                  <strong>{showOdds ? couponOdds.toFixed(2) : "—"}</strong>
                </div>
                <Link className={styles.sideLink} href={couponsHref}>
                  {t("Review coupon")} →
                </Link>
              </>
            ) : (
              <p className={styles.sideNote}>{t("No coupon legs available right now.")}</p>
            )}
          </section>
        </aside>
      </div>

      <nav className={styles.bottomNav} aria-label={t("Member menu")}>
        <Link className={styles.bottomLink} href="/member" data-active="true">
          <IconHome />
          {t("Today's Predictions")}
        </Link>
        <Link className={styles.bottomLink} href={couponsHref}>
          <IconChart />
          {t("Coupons")}
        </Link>
        <Link className={styles.bottomLink} href="/member/results">
          <IconTrophy />
          {t("Results")}
        </Link>
      </nav>
    </div>
  );
}
