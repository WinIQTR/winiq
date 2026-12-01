import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  buildScoreLookupFromPredictions,
  leagueSpecialCouponSignature,
  publishLeagueSpecialCoupons,
  settleLeagueSpecialCoupons,
  summarizeLeagueSpecialHistory,
  syncLeagueSpecialCouponHistory,
} from "@/lib/league-special-coupon-history";
import {
  buildLeagueSpecialCouponBoard,
  type LeagueSpecialCouponBoard,
} from "@/lib/league-special-coupons";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";

function pick(
  overrides: Partial<DashboardPrediction["topPicks"][number]> & {
    market: string;
    selection: string;
    probability: number;
    key: string;
  },
): DashboardPrediction["topPicks"][number] {
  return {
    rank: 1,
    key: overrides.key,
    category: "CORE",
    market: overrides.market,
    selection: overrides.selection,
    probability: overrides.probability,
    fairOdds: overrides.fairOdds ?? 100 / overrides.probability,
    reliabilityScore: overrides.reliabilityScore ?? 85,
    pickScore: overrides.pickScore ?? 75,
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
      pick({
        market: "Match Result",
        selection: "HOME",
        key: "match_result_home",
        probability: 68,
      }),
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

async function run() {
  const dir = await mkdtemp(join(tmpdir(), "lsc-history-"));
  process.env.LEAGUE_SPECIAL_COUPON_HISTORY_PATH = join(
    dir,
    "league-special-coupon-history.json",
  );

  try {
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
            market: "Match Result",
            selection: "HOME",
            key: "match_result_home",
            probability: 68,
          }),
        ],
      }),
      prediction({
        matchId: 2,
        leagueApiId: 135,
        leagueName: "Serie A",
        homeTeam: "Roma",
        awayTeam: "Lazio",
        kickoffAt: day(2),
        confidenceScore: 78,
        topPicks: [
          pick({
            market: "Match Result",
            selection: "HOME",
            key: "match_result_home",
            probability: 65,
          }),
        ],
      }),
      prediction({
        matchId: 3,
        leagueApiId: 135,
        leagueName: "Serie A",
        homeTeam: "Napoli",
        awayTeam: "Juventus",
        kickoffAt: day(3),
        confidenceScore: 76,
        topPicks: [
          pick({
            market: "Total Goals 2.5",
            selection: "OVER",
            key: "total_goals_over_2.5",
            probability: 63,
          }),
        ],
      }),
    ];

    const board = buildLeagueSpecialCouponBoard(rows, { now });
    assert.equal(board.coupons.length, 1);
    const coupon = board.coupons[0]!;
    assert.ok(leagueSpecialCouponSignature(coupon).includes("135"));

    const published = await publishLeagueSpecialCoupons(board, now);
    assert.equal(published.published, 1);
    assert.equal(published.duplicatesSkipped, 0);

    const again = await publishLeagueSpecialCoupons(board, now);
    assert.equal(again.published, 0);
    assert.equal(again.duplicatesSkipped, 1);

    const scores = buildScoreLookupFromPredictions([
      { matchId: 1, finalHomeScore: 2, finalAwayScore: 0 },
      { matchId: 2, finalHomeScore: 1, finalAwayScore: 0 },
      { matchId: 3, finalHomeScore: 2, finalAwayScore: 2 },
    ]);
    const settled = await settleLeagueSpecialCoupons(scores, now);
    assert.ok(settled.pendingEvaluated >= 1);
    assert.equal(settled.won, 1);

    const synced = await syncLeagueSpecialCouponHistory(board, scores, now);
    assert.equal(synced.history.summary.won, 1);
    assert.equal(synced.history.summary.winRate, 100);
    assert.equal(synced.history.coupons[0]?.result, "WON");
    assert.equal(summarizeLeagueSpecialHistory(synced.history.coupons).lost, 0);

    const emptyBoard: LeagueSpecialCouponBoard = {
      generatedAt: now,
      windowStart: now,
      windowEnd: day(7),
      coupons: [],
      emptyLeagues: [],
    };
    const emptySync = await syncLeagueSpecialCouponHistory(
      emptyBoard,
      scores,
      now,
    );
    assert.equal(emptySync.history.summary.total, 1);

    console.log("league-special-coupon-history.selftest: ok");
  } finally {
    delete process.env.LEAGUE_SPECIAL_COUPON_HISTORY_PATH;
    await rm(dir, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
