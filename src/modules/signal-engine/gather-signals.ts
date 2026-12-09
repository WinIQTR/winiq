import { InjuryStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { computeUncertaintyBuffer } from "@/modules/decision-engine";
import { calculateHeadToHead } from "@/modules/head-to-head-engine";
import type { MatchPredictionResult } from "@/modules/prediction-engine";
import type { GoalProbabilityResult } from "@/modules/goal-probability-engine";
import type { MatchRatingResult } from "@/modules/rating-engine";
import { calculateSquadStrength } from "@/modules/squad-strength-engine";
import { evaluateOddsFreshness } from "@/modules/value-bet-engine/odds-freshness";

import { loadMatchKnowledgePoolCompare } from "@/lib/team-knowledge-pool";

import {
  SIGNAL_H2H_MIN_SAMPLE,
  SIGNAL_ODDS_MIN_BOOKS,
} from "./constants";
import type { RawSignalInput } from "./blend-score";
import { clamp, ratingDeltaToUnit, round, sigmoidUnit } from "./normalize";

const ACTIVE_INJURY_STATUSES: InjuryStatus[] = [
  InjuryStatus.INJURED,
  InjuryStatus.DOUBTFUL,
  InjuryStatus.RECOVERING,
];

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[mid]!;
}

async function gatherOddsEdgeSignal(options: {
  matchId: number;
  kickoffAt: Date;
  classicHome: number;
  classicDraw: number;
  classicAway: number;
}): Promise<RawSignalInput> {
  const snapshots = await prisma.oddsSnapshot.findMany({
    where: { matchId: options.matchId },
    orderBy: [{ bookmakerId: "asc" }, { sourceUpdatedAt: "desc" }],
    select: {
      bookmakerId: true,
      sourceUpdatedAt: true,
      capturedAt: true,
      bookmaker: { select: { name: true, isActive: true } },
      markets: {
        select: {
          marketFamily: true,
          selections: {
            select: {
              selectionName: true,
              decimalOdds: true,
              normalizedProbability: true,
              impliedProbability: true,
            },
          },
        },
      },
    },
  });

  const latest = snapshots.filter(
    (snapshot, index, all) =>
      all.findIndex((c) => c.bookmakerId === snapshot.bookmakerId) === index &&
      snapshot.bookmaker.isActive,
  );

  type Quote = {
    bookmakerId: number;
    selection: "HOME" | "DRAW" | "AWAY";
    normalized: number;
    sourceUpdatedAt: Date;
    capturedAt: Date;
  };

  const quotes: Quote[] = [];
  for (const snapshot of latest) {
    for (const market of snapshot.markets) {
      if (market.marketFamily !== "MATCH_RESULT") continue;
      for (const selection of market.selections) {
        if (
          selection.selectionName !== "HOME" &&
          selection.selectionName !== "DRAW" &&
          selection.selectionName !== "AWAY"
        ) {
          continue;
        }
        const normalized =
          selection.normalizedProbability ??
          selection.impliedProbability ??
          null;
        if (normalized === null || !Number.isFinite(normalized)) continue;
        quotes.push({
          bookmakerId: snapshot.bookmakerId,
          selection: selection.selectionName,
          normalized,
          sourceUpdatedAt: snapshot.sourceUpdatedAt,
          capturedAt: snapshot.capturedAt,
        });
      }
    }
  }

  const books = new Set(quotes.map((q) => q.bookmakerId));
  if (books.size < SIGNAL_ODDS_MIN_BOOKS) {
    return {
      key: "oddsEdge",
      value: null,
      available: false,
      note: `OddsEdge gated: ${books.size} books (need ≥${SIGNAL_ODDS_MIN_BOOKS}).`,
    };
  }

  const now = new Date();
  const freshBooks = new Set<number>();
  for (const quote of quotes) {
    const freshness = evaluateOddsFreshness({
      now,
      kickoffAt: options.kickoffAt,
      sourceUpdatedAt: quote.sourceUpdatedAt,
      capturedAt: quote.capturedAt,
      maximumCaptureAgeMinutes: 390,
    });
    if (freshness.sourceIsFresh && freshness.captureIsFresh) {
      freshBooks.add(quote.bookmakerId);
    }
  }

  if (freshBooks.size < SIGNAL_ODDS_MIN_BOOKS) {
    return {
      key: "oddsEdge",
      value: null,
      available: false,
      note: `OddsEdge gated: freshness failed (${freshBooks.size} fresh books).`,
    };
  }

  const homeMarket = median(
    quotes.filter((q) => q.selection === "HOME" && freshBooks.has(q.bookmakerId)).map((q) => q.normalized),
  );
  const awayMarket = median(
    quotes.filter((q) => q.selection === "AWAY" && freshBooks.has(q.bookmakerId)).map((q) => q.normalized),
  );

  // Model vs market edge on decisive sides (pp). Positive = model likes home more than market.
  const homeEdge = options.classicHome - homeMarket;
  const awayEdge = options.classicAway - awayMarket;
  const netEdge = homeEdge - awayEdge;
  const unit = clamp(sigmoidUnit(netEdge / 8, 1), 0.05, 0.95);

  return {
    key: "oddsEdge",
    value: round(unit, 4),
    available: true,
    note: `OddsEdge from ${freshBooks.size} fresh books (de-vig/normalized market P).`,
  };
}

async function gatherInjurySignal(options: {
  homeTeamId: number;
  awayTeamId: number;
}): Promise<RawSignalInput> {
  const rows = await prisma.injury.findMany({
    where: {
      teamId: { in: [options.homeTeamId, options.awayTeamId] },
      actualReturnDate: null,
      status: { in: ACTIVE_INJURY_STATUSES },
    },
    select: { teamId: true, status: true },
    take: 80,
  });

  if (rows.length === 0) {
    return {
      key: "injury",
      value: null,
      available: false,
      note: "Injury signal unused: no open Neon Injury rows for either side.",
    };
  }

  const weightFor = (status: InjuryStatus): number => {
    if (status === InjuryStatus.INJURED) return 1;
    if (status === InjuryStatus.DOUBTFUL) return 0.6;
    if (status === InjuryStatus.RECOVERING) return 0.35;
    return 0.2;
  };

  let homePenalty = 0;
  let awayPenalty = 0;
  for (const row of rows) {
    const w = weightFor(row.status);
    if (row.teamId === options.homeTeamId) homePenalty += w;
    else awayPenalty += w;
  }

  // Soft Ideal XI style: fewer injuries → higher unit. Cap at ~4 "injured-equivalent".
  const homeAvail = 1 - clamp(homePenalty / 4, 0, 1);
  const awayAvail = 1 - clamp(awayPenalty / 4, 0, 1);
  const unit = clamp(0.5 + (homeAvail - awayAvail) / 2, 0, 1);

  return {
    key: "injury",
    value: round(unit, 4),
    available: true,
    note: `Injury soft penalty home=${round(homePenalty, 2)} away=${round(awayPenalty, 2)}.`,
  };
}

async function gatherSquadXiSignal(options: {
  matchId: number;
  homeTeamId: number;
  awayTeamId: number;
}): Promise<RawSignalInput> {
  try {
    const [home, away] = await Promise.all([
      calculateSquadStrength({
        matchId: options.matchId,
        teamId: options.homeTeamId,
      }),
      calculateSquadStrength({
        matchId: options.matchId,
        teamId: options.awayTeamId,
      }),
    ]);

    const homeXi = home.scores.startingEleven;
    const awayXi = away.scores.startingEleven;
    if (!Number.isFinite(homeXi) || !Number.isFinite(awayXi)) {
      return {
        key: "squadXi",
        value: null,
        available: false,
        note: "SquadXi unavailable: startingEleven not finite.",
      };
    }

    const unit = ratingDeltaToUnit(homeXi - awayXi, 12);
    return {
      key: "squadXi",
      value: unit,
      available: unit !== null,
      note: `SquadXi from starting_eleven_strength delta (${round(homeXi, 1)} vs ${round(awayXi, 1)}).`,
    };
  } catch (error) {
    return {
      key: "squadXi",
      value: null,
      available: false,
      note: `SquadXi unavailable: ${error instanceof Error ? error.message : "unknown"}`,
    };
  }
}

async function gatherKnowledgePoolSignal(options: {
  matchId: number;
  homeTeamId: number;
  awayTeamId: number;
}): Promise<RawSignalInput> {
  try {
    const compared = await loadMatchKnowledgePoolCompare({
      matchId: options.matchId,
      homeTeamId: options.homeTeamId,
      awayTeamId: options.awayTeamId,
    });
    if (!compared || compared.unit == null) {
      return {
        key: "knowledgePool",
        value: null,
        available: false,
        note: compared?.note ?? "Knowledge pool unavailable.",
      };
    }
    return {
      key: "knowledgePool",
      value: compared.unit,
      available: true,
      note: compared.note,
    };
  } catch (error) {
    return {
      key: "knowledgePool",
      value: null,
      available: false,
      note: `Knowledge pool unavailable: ${
        error instanceof Error ? error.message : "unknown"
      }`,
    };
  }
}

async function gatherH2hSignal(matchId: number): Promise<RawSignalInput> {
  try {
    // Pull enough history so sample≥6 can unlock H2H weight.
    const h2h = await calculateHeadToHead(matchId, 12);
    if (h2h.sampleSize < SIGNAL_H2H_MIN_SAMPLE) {
      return {
        key: "h2h",
        value: null,
        available: false,
        note: `H2H weight 0: sample=${h2h.sampleSize} < ${SIGNAL_H2H_MIN_SAMPLE}.`,
      };
    }

    const unit = clamp(
      0.5 + (h2h.homeWinRate - h2h.awayWinRate) / 200,
      0,
      1,
    );
    return {
      key: "h2h",
      value: round(unit, 4),
      available: true,
      note: `H2H sample=${h2h.sampleSize} homeWR=${h2h.homeWinRate} awayWR=${h2h.awayWinRate}.`,
    };
  } catch (error) {
    return {
      key: "h2h",
      value: null,
      available: false,
      note: `H2H unavailable: ${error instanceof Error ? error.message : "unknown"}`,
    };
  }
}

export async function gatherSignalInputs(options: {
  matchId: number;
  classic: MatchPredictionResult;
  rating: MatchRatingResult;
  goalModel: GoalProbabilityResult;
  homeTeamId: number;
  awayTeamId: number;
  kickoffAt: Date;
}): Promise<RawSignalInput[]> {
  const { classic, rating, goalModel } = options;

  const formDelta =
    rating.home.form !== null && rating.away.form !== null
      ? rating.home.form - rating.away.form
      : null;
  const formUnit = ratingDeltaToUnit(formDelta, 15);

  const strengthUnit = ratingDeltaToUnit(rating.ratingDifference, 15);

  const homeXgShot =
    rating.home.xg !== null || rating.home.shotThreat !== null
      ? ((rating.home.xg ?? rating.home.shotThreat ?? 50) +
          (rating.home.shotThreat ?? rating.home.xg ?? 50)) /
        2
      : null;
  const awayXgShot =
    rating.away.xg !== null || rating.away.shotThreat !== null
      ? ((rating.away.xg ?? rating.away.shotThreat ?? 50) +
          (rating.away.shotThreat ?? rating.away.xg ?? 50)) /
        2
      : null;
  const xgShotUnit =
    homeXgShot !== null && awayXgShot !== null
      ? ratingDeltaToUnit(homeXgShot - awayXgShot, 15)
      : null;

  const disagreement =
    Math.abs(classic.poissonProbabilities.home - classic.finalProbabilities.home) / 100 +
    Math.abs(classic.poissonProbabilities.away - classic.finalProbabilities.away) / 100;
  const dataQuality01 = clamp(classic.poissonConfidence.dataQualityScore / 100, 0, 1);
  const uncertaintyBuffer = computeUncertaintyBuffer({
    modelDisagreement: clamp(disagreement / 2, 0, 1),
    dataQuality: dataQuality01,
    historicalSamples: goalModel.dataQuality.leagueMatches,
    minimumHistoricalSamples: 40,
  });

  const [squadXi, injury, oddsEdge, h2h, knowledgePool] = await Promise.all([
    gatherSquadXiSignal({
      matchId: options.matchId,
      homeTeamId: options.homeTeamId,
      awayTeamId: options.awayTeamId,
    }),
    gatherInjurySignal({
      homeTeamId: options.homeTeamId,
      awayTeamId: options.awayTeamId,
    }),
    gatherOddsEdgeSignal({
      matchId: options.matchId,
      kickoffAt: options.kickoffAt,
      classicHome: classic.finalProbabilities.home,
      classicDraw: classic.finalProbabilities.draw,
      classicAway: classic.finalProbabilities.away,
    }),
    gatherH2hSignal(options.matchId),
    gatherKnowledgePoolSignal({
      matchId: options.matchId,
      homeTeamId: options.homeTeamId,
      awayTeamId: options.awayTeamId,
    }),
  ]);

  return [
    {
      key: "form",
      value: formUnit,
      available: formUnit !== null,
      note:
        formUnit === null
          ? "Form unavailable from Rating Engine."
          : "Form from Rating Engine venue/last-form categories.",
    },
    {
      key: "strength",
      value: strengthUnit,
      available: strengthUnit !== null,
      note:
        strengthUnit === null
          ? "Strength unavailable (ratingDifference null)."
          : "Strength from Massey/Pi/Colley-backed Rating overall delta.",
    },
    {
      key: "xgShot",
      value: xgShotUnit,
      available: xgShotUnit !== null,
      note:
        xgShotUnit === null
          ? "XgShot unavailable (xG stub and/or shot-threat missing)."
          : "XgShot blends Rating xG + shotThreat (shot-threat live; xG when Neon has expectedGoals).",
    },
    squadXi,
    injury,
    oddsEdge,
    h2h,
    knowledgePool,
    {
      key: "uncertainty",
      value: round(clamp(uncertaintyBuffer / 0.15, 0, 1), 4),
      available: true,
      note: "Uncertainty from decision-engine buffer (disagreement + data quality).",
    },
  ];
}
