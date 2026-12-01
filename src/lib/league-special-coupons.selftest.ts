import assert from "node:assert/strict";

import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import {
  buildLeagueSpecialCouponBoard,
  LEAGUE_SPECIAL_MAX_LEGS,
  scoreLeagueSpecialTrust,
} from "@/lib/league-special-coupons";

function pick(
  overrides: Partial<DashboardPrediction["topPicks"][number]> & {
    market: string;
    selection: string;
    probability: number;
    key?: string;
  },
): DashboardPrediction["topPicks"][number] {
  return {
    rank: 1,
    key:
      overrides.key ??
      (overrides.selection === "HOME"
        ? "match_result_home"
        : overrides.selection === "DRAW"
          ? "match_result_draw"
          : overrides.selection === "AWAY"
            ? "match_result_away"
            : overrides.selection === "OVER"
              ? "total_goals_over_2.5"
              : overrides.selection === "UNDER"
                ? "total_goals_under_2.5"
                : `${overrides.market}:${overrides.selection}`),
    category: "CORE",
    market: overrides.market,
    selection: overrides.selection,
    probability: overrides.probability,
    fairOdds: overrides.fairOdds ?? 100 / overrides.probability,
    reliabilityScore: overrides.reliabilityScore ?? 80,
    pickScore: overrides.pickScore ?? 70,
    historicalHitRate: null,
    historicalSamples: 0,
    thresholdHitRate: null,
    thresholdSamples: 0,
    tier: "HIGH",
    reasons: [],
  };
}

function prediction(
  partial: Partial<DashboardPrediction> & {
    matchId: number;
    leagueApiId: number;
    leagueName: string;
    kickoffAt: Date;
  },
): DashboardPrediction {
  return {
    dataMode: "LIVE",
    homeTeam: partial.homeTeam ?? "Home",
    awayTeam: partial.awayTeam ?? "Away",
    homeTeamLogo: null,
    awayTeamLogo: null,
    homeProbability: 40,
    drawProbability: 25,
    awayProbability: 35,
    predictedOutcome: "HOME",
    predictedProbability: 40,
    confidenceScore: partial.confidenceScore ?? 72,
    confidenceLevel: "HIGH",
    expectedHomeGoals: 1.2,
    expectedAwayGoals: 1.0,
    popularPicks: [],
    topPicks: partial.topPicks ?? [
      pick({ market: "Match Result", selection: "HOME", probability: 68 }),
    ],
    marketCount: 1,
    homeRating: null,
    awayRating: null,
    homeAttack: null,
    awayAttack: null,
    homeDefense: null,
    awayDefense: null,
    homeForm: null,
    awayForm: null,
    homeFitness: null,
    awayFitness: null,
    ratingDifference: null,
    ratingEdge: "NONE",
    warnings: [],
    settlementStatus: "PENDING",
    ...partial,
  };
}

function run() {
  assert.ok(scoreLeagueSpecialTrust({
    probability: 80,
    reliabilityScore: 90,
    confidenceScore: 70,
  }) > scoreLeagueSpecialTrust({
    probability: 56,
    reliabilityScore: 60,
    confidenceScore: 50,
  }));

  const now = new Date("2026-12-01T12:00:00+03:00");
  const day = (offset: number) =>
    new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);

  const rows: DashboardPrediction[] = [
    prediction({
      matchId: 1,
      leagueApiId: 135,
      leagueName: "Serie A",
      homeTeam: "Inter",
      awayTeam: "Milan",
      kickoffAt: day(1),
      confidenceScore: 80,
      topPicks: [
        pick({
          market: "Total Goals 2.5",
          selection: "UNDER",
          probability: 74,
          reliabilityScore: 88,
        }),
      ],
    }),
    prediction({
      matchId: 2,
      leagueApiId: 135,
      leagueName: "Serie A",
      homeTeam: "Juventus",
      awayTeam: "Roma",
      kickoffAt: day(2),
      confidenceScore: 78,
      topPicks: [
        pick({
          market: "Both Teams To Score",
          selection: "NO",
          probability: 71,
          reliabilityScore: 84,
        }),
      ],
    }),
    prediction({
      matchId: 3,
      leagueApiId: 135,
      leagueName: "Serie A",
      homeTeam: "Napoli",
      awayTeam: "Lazio",
      kickoffAt: day(3),
      confidenceScore: 76,
      topPicks: [
        pick({
          market: "Match Result",
          selection: "HOME",
          probability: 69,
          reliabilityScore: 82,
        }),
      ],
    }),
    prediction({
      matchId: 4,
      leagueApiId: 135,
      leagueName: "Serie A",
      homeTeam: "Atalanta",
      awayTeam: "Fiorentina",
      kickoffAt: day(4),
      confidenceScore: 75,
      topPicks: [
        pick({
          market: "Double Chance",
          selection: "1X",
          probability: 77,
          reliabilityScore: 86,
        }),
      ],
    }),
    prediction({
      matchId: 5,
      leagueApiId: 135,
      leagueName: "Serie A",
      homeTeam: "Torino",
      awayTeam: "Bologna",
      kickoffAt: day(5),
      confidenceScore: 70,
      topPicks: [
        pick({
          market: "Match Result",
          selection: "DRAW",
          probability: 58,
          reliabilityScore: 70,
        }),
      ],
    }),
    prediction({
      matchId: 10,
      leagueApiId: 39,
      leagueName: "Premier League",
      homeTeam: "Arsenal",
      awayTeam: "Chelsea",
      kickoffAt: day(1),
      topPicks: [
        pick({
          market: "Match Result",
          selection: "HOME",
          probability: 66,
          reliabilityScore: 80,
        }),
      ],
    }),
    prediction({
      matchId: 11,
      leagueApiId: 39,
      leagueName: "Premier League",
      homeTeam: "Liverpool",
      awayTeam: "Everton",
      kickoffAt: day(2),
      topPicks: [
        pick({
          market: "Total Goals 2.5",
          selection: "OVER",
          probability: 64,
          reliabilityScore: 78,
        }),
      ],
    }),
  ];

  const board = buildLeagueSpecialCouponBoard(rows, { now });
  const serieA = board.coupons.find((coupon) => coupon.leagueApiId === 135);
  assert.ok(serieA, "Serie A coupon expected");
  assert.equal(serieA.legs.length, LEAGUE_SPECIAL_MAX_LEGS);
  assert.equal(serieA.legs[0]?.matchId, 1);
  assert.ok(serieA.legs.every((leg) => leg.leagueApiId === 135));
  assert.ok(
    serieA.legs.every((leg) => typeof leg.marketKey === "string" && leg.marketKey.length > 0),
    "each leg must carry settleable marketKey",
  );

  const onlyItaly = buildLeagueSpecialCouponBoard(rows, {
    now,
    leagueApiId: 135,
  });
  assert.equal(onlyItaly.coupons.length, 1);
  assert.equal(onlyItaly.coupons[0]?.leagueApiId, 135);

  console.log("league-special-coupons.selftest: ok");
}

run();
