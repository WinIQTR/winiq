import {
  ACTIVE_COMPETITIONS,
  type TargetCompetition,
} from "@/config/competitions";
import { ACTIVE_SEASON_YEAR, isDateInSeason } from "@/config/season";
import {
  COUPON_MIN_LEG_ODDS,
  historicalTrustBoost,
  isRefereeSensitiveMarket,
  passesCorrelationGate,
  passesExpectedGoalsGate,
  passesHistoricalGate,
  passesMinLegOdds,
  passesSquadGate,
  roundTrust,
} from "@/lib/coupon-trust-filters";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";

function readableSelection(
  market: string,
  selection: string,
  home: string,
  away: string,
): string {
  const value = selection.toUpperCase();
  const side =
    value === "HOME"
      ? home
      : value === "AWAY"
        ? away
        : value === "DRAW"
          ? "Beraberlik"
          : value === "NONE"
            ? "Gol yok"
            : selection;
  const line = market.match(/(\d+(?:\.\d+)?)/)?.[1];
  if (/TOTAL_GOALS|TOTAL GOAL|GOL/i.test(market)) {
    return `${value.includes("OVER") || value.includes("ÜST") ? "Üst" : "Alt"}${line ? ` ${line} gol` : ""}`;
  }
  if (/BTTS|KARŞILIKLI/i.test(market)) {
    return value.includes("YES") || value.includes("EVET")
      ? "Karşılıklı gol: Evet"
      : "Karşılıklı gol: Hayır";
  }
  if (/DOUBLE CHANCE|ÇİFTE/i.test(market)) return side;
  return side;
}

/** H — high-trust league special is a 2-leg product. */
export const LEAGUE_SPECIAL_MIN_LEGS = 2;
export const LEAGUE_SPECIAL_MAX_LEGS = 2;
export const LEAGUE_SPECIAL_WINDOW_DAYS = 7;
export const LEAGUE_SPECIAL_MIN_PROBABILITY = 62;
export const LEAGUE_SPECIAL_MIN_TRUST = 68;
export const LEAGUE_SPECIAL_MIN_LEG_ODDS = COUPON_MIN_LEG_ODDS;

const ISTANBUL_TIME_ZONE = "Europe/Istanbul";

export type LeagueSpecialCouponLeg = {
  matchId: number;
  kickoffAt: Date;
  leagueApiId: number;
  leagueName: string;
  homeTeam: string;
  awayTeam: string;
  homeTeamLogo: string | null;
  awayTeamLogo: string | null;
  marketKey: string;
  market: string;
  selection: string;
  selectionLabel: string;
  probability: number;
  fairOdds: number | null;
  reliabilityScore: number;
  confidenceScore: number;
  trustScore: number;
};

export type LeagueSpecialCoupon = {
  leagueApiId: number;
  leagueName: string;
  leagueShortName: string;
  country: string | null;
  kind: TargetCompetition["kind"];
  legs: LeagueSpecialCouponLeg[];
  combinedModelProbability: number;
  averageTrustScore: number;
  averageProbability: number;
  combinedFairOdds: number | null;
};

export type LeagueSpecialCouponBoard = {
  generatedAt: Date;
  windowStart: Date;
  windowEnd: Date;
  coupons: LeagueSpecialCoupon[];
  emptyLeagues: Array<{
    leagueApiId: number;
    leagueName: string;
    leagueShortName: string;
    reason: string;
  }>;
};

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function istanbulStartOfDay(value: Date): Date {
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
  return new Date(`${key}T00:00:00+03:00`);
}

function isUpcomingPending(
  prediction: DashboardPrediction,
  now: Date,
  windowEnd: Date,
): boolean {
  if (!isDateInSeason(prediction.kickoffAt, ACTIVE_SEASON_YEAR)) return false;
  if (
    prediction.settlementStatus &&
    prediction.settlementStatus !== "PENDING"
  ) {
    return false;
  }
  return prediction.kickoffAt >= now && prediction.kickoffAt < windowEnd;
}

function competitionFor(leagueApiId: number): TargetCompetition | null {
  return ACTIVE_COMPETITIONS.find((row) => row.apiId === leagueApiId) ?? null;
}

/**
 * Trust score for ranking “en çok güvendiğim” legs.
 * Blend reliability, selection probability, and match confidence.
 */
export function scoreLeagueSpecialTrust(input: {
  probability: number;
  reliabilityScore: number;
  confidenceScore: number;
  pickScore?: number;
  historicalHitRate?: number | null;
  historicalSamples?: number;
}): number {
  const pickBoost =
    typeof input.pickScore === "number" && Number.isFinite(input.pickScore)
      ? Math.min(100, Math.max(0, input.pickScore)) * 0.1
      : 0;
  const historyBoost = historicalTrustBoost({
    hitRate: input.historicalHitRate ?? null,
    samples: input.historicalSamples ?? 0,
  });
  return roundTrust(
    input.reliabilityScore * 0.4 +
      input.probability * 0.32 +
      input.confidenceScore * 0.18 +
      pickBoost +
      historyBoost,
    2,
  );
}

function bestLegForPrediction(
  prediction: DashboardPrediction,
): LeagueSpecialCouponLeg | null {
  if (
    !passesSquadGate({
      warnings: prediction.warnings,
      homeFitness: prediction.homeFitness,
      awayFitness: prediction.awayFitness,
    })
  ) {
    return null;
  }

  const picks = [...(prediction.topPicks ?? [])].filter((pick) => {
    if (
      typeof pick.probability !== "number" ||
      pick.probability < LEAGUE_SPECIAL_MIN_PROBABILITY ||
      !pick.market ||
      !pick.selection
    ) {
      return false;
    }
    if (!passesMinLegOdds(pick.fairOdds)) return false;
    if (
      !passesHistoricalGate({
        hitRate: pick.historicalHitRate,
        samples: pick.historicalSamples ?? 0,
        strict: true,
      })
    ) {
      return false;
    }
    if (
      !passesExpectedGoalsGate({
        marketKey: pick.key,
        selection: pick.selection,
        expectedHomeGoals: prediction.expectedHomeGoals,
        expectedAwayGoals: prediction.expectedAwayGoals,
      })
    ) {
      return false;
    }
    // F — skip referee-sensitive markets until dedicated ref support is wired.
    if (isRefereeSensitiveMarket(pick.key, pick.market)) return false;
    return true;
  });

  if (picks.length === 0) return null;

  const ranked = picks
    .map((pick) => {
      const trustScore = scoreLeagueSpecialTrust({
        probability: pick.probability,
        reliabilityScore: pick.reliabilityScore,
        confidenceScore: prediction.confidenceScore,
        pickScore: pick.pickScore,
        historicalHitRate: pick.historicalHitRate,
        historicalSamples: pick.historicalSamples,
      });
      return { pick, trustScore };
    })
    .sort(
      (a, b) =>
        b.trustScore - a.trustScore ||
        b.pick.probability - a.pick.probability ||
        b.pick.reliabilityScore - a.pick.reliabilityScore,
    );

  const best = ranked[0];
  if (!best || best.trustScore < LEAGUE_SPECIAL_MIN_TRUST) return null;

  return {
    matchId: prediction.matchId,
    kickoffAt: prediction.kickoffAt,
    leagueApiId: prediction.leagueApiId,
    leagueName: prediction.leagueName,
    homeTeam: prediction.homeTeam,
    awayTeam: prediction.awayTeam,
    homeTeamLogo: prediction.homeTeamLogo,
    awayTeamLogo: prediction.awayTeamLogo,
    marketKey: best.pick.key,
    market: best.pick.market,
    selection: best.pick.selection,
    selectionLabel: readableSelection(
      best.pick.market,
      best.pick.selection,
      prediction.homeTeam,
      prediction.awayTeam,
    ),
    probability: round(best.pick.probability, 1),
    fairOdds: best.pick.fairOdds,
    reliabilityScore: round(best.pick.reliabilityScore, 1),
    confidenceScore: round(prediction.confidenceScore, 1),
    trustScore: best.trustScore,
  };
}

function selectTrustedLegs(
  legs: readonly LeagueSpecialCouponLeg[],
  maxLegs: number,
): LeagueSpecialCouponLeg[] {
  const ranked = [...legs].sort(
    (a, b) =>
      b.trustScore - a.trustScore ||
      b.probability - a.probability ||
      a.kickoffAt.getTime() - b.kickoffAt.getTime(),
  );
  const selected: LeagueSpecialCouponLeg[] = [];
  for (const leg of ranked) {
    const trial = [...selected, leg];
    if (
      !passesCorrelationGate(
        trial.map((row) => ({
          marketKey: row.marketKey,
          market: row.market,
          selection: row.selection,
          leagueApiId: row.leagueApiId,
          leagueName: row.leagueName,
        })),
      )
    ) {
      continue;
    }
    selected.push(leg);
    if (selected.length >= maxLegs) break;
  }
  return selected;
}

function summarizeLegs(legs: LeagueSpecialCouponLeg[]): {
  combinedModelProbability: number;
  averageTrustScore: number;
  averageProbability: number;
  combinedFairOdds: number | null;
} {
  if (legs.length === 0) {
    return {
      combinedModelProbability: 0,
      averageTrustScore: 0,
      averageProbability: 0,
      combinedFairOdds: null,
    };
  }

  const combinedModelProbability = round(
    legs.reduce((total, leg) => total * (leg.probability / 100), 1) * 100,
    1,
  );
  const averageTrustScore = round(
    legs.reduce((total, leg) => total + leg.trustScore, 0) / legs.length,
    1,
  );
  const averageProbability = round(
    legs.reduce((total, leg) => total + leg.probability, 0) / legs.length,
    1,
  );

  const fairOdds = legs.every(
    (leg) => typeof leg.fairOdds === "number" && leg.fairOdds > 1,
  )
    ? round(
        legs.reduce((total, leg) => total * (leg.fairOdds as number), 1),
        2,
      )
    : null;

  return {
    combinedModelProbability,
    averageTrustScore,
    averageProbability,
    combinedFairOdds: fairOdds,
  };
}

export function buildLeagueSpecialCouponBoard(
  predictions: readonly DashboardPrediction[],
  options?: {
    now?: Date;
    windowDays?: number;
    maxLegs?: number;
    minLegs?: number;
    leagueApiId?: number | null;
  },
): LeagueSpecialCouponBoard {
  const now = options?.now ?? new Date();
  const windowDays = options?.windowDays ?? LEAGUE_SPECIAL_WINDOW_DAYS;
  const maxLegs = options?.maxLegs ?? LEAGUE_SPECIAL_MAX_LEGS;
  const minLegs = options?.minLegs ?? LEAGUE_SPECIAL_MIN_LEGS;
  const windowStart = istanbulStartOfDay(now);
  const windowEnd = new Date(
    windowStart.getTime() + windowDays * 24 * 60 * 60 * 1000,
  );

  const upcoming = predictions.filter((prediction) =>
    isUpcomingPending(prediction, now, windowEnd),
  );

  const byLeague = new Map<number, LeagueSpecialCouponLeg[]>();
  for (const prediction of upcoming) {
    const competition = competitionFor(prediction.leagueApiId);
    if (!competition) continue;
    if (
      options?.leagueApiId != null &&
      prediction.leagueApiId !== options.leagueApiId
    ) {
      continue;
    }

    const leg = bestLegForPrediction(prediction);
    if (!leg) continue;

    const bucket = byLeague.get(prediction.leagueApiId) ?? [];
    bucket.push(leg);
    byLeague.set(prediction.leagueApiId, bucket);
  }

  const coupons: LeagueSpecialCoupon[] = [];
  const emptyLeagues: LeagueSpecialCouponBoard["emptyLeagues"] = [];

  const leagues =
    options?.leagueApiId != null
      ? ACTIVE_COMPETITIONS.filter((row) => row.apiId === options.leagueApiId)
      : ACTIVE_COMPETITIONS;

  for (const league of leagues) {
    const selected = selectTrustedLegs(
      byLeague.get(league.apiId) ?? [],
      maxLegs,
    );
    if (selected.length < minLegs) {
      emptyLeagues.push({
        leagueApiId: league.apiId,
        leagueName: league.name,
        leagueShortName: league.shortName,
        reason:
          selected.length === 0
            ? "Bu hafta bu ligde yeterince güvenilir seçim yok (min oran 1.24, trust ve geçmiş isabet kapıları)."
            : `En az ${minLegs} maç gerekir; şu an ${selected.length} aday var.`,
      });
      continue;
    }

    const summary = summarizeLegs(selected);
    coupons.push({
      leagueApiId: league.apiId,
      leagueName: league.name,
      leagueShortName: league.shortName,
      country: league.country,
      kind: league.kind,
      legs: selected,
      ...summary,
    });
  }

  coupons.sort(
    (a, b) =>
      b.averageTrustScore - a.averageTrustScore ||
      b.averageProbability - a.averageProbability ||
      a.leagueName.localeCompare(b.leagueName, "tr"),
  );

  return {
    generatedAt: now,
    windowStart,
    windowEnd,
    coupons,
    emptyLeagues,
  };
}

export function serializeLeagueSpecialCouponBoard(
  board: LeagueSpecialCouponBoard,
) {
  return {
    generatedAt: board.generatedAt.toISOString(),
    windowStart: board.windowStart.toISOString(),
    windowEnd: board.windowEnd.toISOString(),
    coupons: board.coupons.map((coupon) => ({
      ...coupon,
      legs: coupon.legs.map((leg) => ({
        ...leg,
        kickoffAt: leg.kickoffAt.toISOString(),
      })),
    })),
    emptyLeagues: board.emptyLeagues,
  };
}

export type SerializedLeagueSpecialCouponBoard = ReturnType<
  typeof serializeLeagueSpecialCouponBoard
>;
