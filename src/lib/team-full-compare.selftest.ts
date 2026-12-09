import assert from "node:assert/strict";

import type { KnowledgePoolFormWindow } from "@/lib/team-knowledge-pool-shared";
import type { KnowledgePoolStatAverages } from "@/lib/team-knowledge-pool-shared";
import type { TeamHubPerformance } from "@/lib/team-hub";
import {
  betterSide,
  buildSquadCompareAggregates,
  buildTeamFullCompare,
  formatCompareValue,
  teamComparePath,
  TEAM_FULL_COMPARE_VERSION,
} from "@/lib/team-full-compare-shared";

const emptyForm = (n: number): KnowledgePoolFormWindow => ({
  n,
  wins: Math.floor(n / 2),
  draws: 1,
  losses: Math.max(0, n - Math.floor(n / 2) - 1),
  ppg: 1.6,
  gfAvg: 1.4,
  gaAvg: 1.1,
  over25Rate: 0.5,
  bttsRate: 0.4,
  unbeatenStreak: 2,
});

const emptyStats = (): KnowledgePoolStatAverages => ({
  sampleSize: 8,
  avgPossession: 52,
  avgShots: 12,
  avgShotsOnTarget: 4.5,
  avgCorners: 5,
  avgFouls: 11,
  avgYellowCards: 2.1,
  avgRedCards: 0.1,
  avgXg: 1.3,
  avgPasses: 420,
  avgDuelsWon: 48,
  avgSaves: 3.2,
});

const perf = (gf: number, ga: number): TeamHubPerformance => ({
  played: 10,
  won: 5,
  drawn: 2,
  lost: 3,
  goalsFor: gf,
  goalsAgainst: ga,
  cleanSheet: 3,
  failedToScore: 1,
  form: "WWDLW",
  avgPossession: 51,
  avgShots: 11,
  avgShotsOnTarget: 4,
  avgCorners: 4.5,
  avgXg: 1.2,
  avgFouls: 10,
  avgOffsides: 1.5,
  avgYellowCards: 2,
  avgRedCards: 0.05,
  matchStatSamples: 8,
  squadPlayerCount: 20,
  squadGoals: gf,
  squadAssists: 8,
  squadAvgRating: 6.9,
  squadMinutes: 9000,
  fineFields: [],
});

assert.equal(teamComparePath(42), "/member/matches/42/compare");
assert.equal(TEAM_FULL_COMPARE_VERSION, "team-full-compare@v2");

assert.equal(betterSide(2, 1, "higher"), "home");
assert.equal(betterSide(2, 1, "lower"), "away");
assert.equal(betterSide(1, 1, "higher"), "even");
assert.equal(betterSide(null, 1, "higher"), null);

const squad = buildSquadCompareAggregates(
  [
    {
      appearances: 10,
      minutes: 800,
      passes: 400,
      passAccuracy: 85,
      keyPasses: 20,
      tackles: 30,
      interceptions: 15,
      clearances: 40,
      duels: 100,
      duelsWon: 55,
      saves: 0,
    },
    {
      appearances: 8,
      minutes: 700,
      passes: 200,
      passAccuracy: 80,
      keyPasses: 10,
      tackles: 10,
      interceptions: 5,
      clearances: 10,
      duels: 50,
      duelsWon: 20,
      saves: 12,
    },
  ],
  10,
);
assert.ok(squad);
assert.equal(squad.passAccuracy, 83.3);
assert.equal(squad.duelsWonPct, 50);
assert.ok((squad.tacklesPerGame ?? 0) > 0);

const compared = buildTeamFullCompare({
  matchId: 99,
  home: {
    teamId: 1,
    teamName: "Home FC",
    logoUrl: null,
    leagueName: "Test League",
    seasonYear: 2025,
  },
  away: {
    teamId: 2,
    teamName: "Away United",
    logoUrl: null,
    leagueName: "Test League",
    seasonYear: 2025,
  },
  homeStats: {
    form: emptyForm(10),
    stats: emptyStats(),
    performance: perf(18, 10),
    winiqRating: 7.1,
    standingRank: 3,
    squad,
  },
  awayStats: {
    form: {
      ...emptyForm(10),
      ppg: 1.1,
      gfAvg: 0.9,
      gaAvg: 1.5,
    },
    stats: {
      ...emptyStats(),
      avgPossession: 44,
      avgShots: 9,
      avgYellowCards: 2.8,
    },
    performance: perf(12, 16),
    winiqRating: 6.6,
    standingRank: 12,
    squad: buildSquadCompareAggregates(
      [
        {
          appearances: 10,
          minutes: 800,
          passes: 300,
          passAccuracy: 78,
          keyPasses: 8,
          tackles: 20,
          interceptions: 10,
          clearances: 50,
          duels: 90,
          duelsWon: 40,
          saves: 8,
        },
      ],
      10,
    ),
  },
});

assert.equal(compared.hasData, true);
assert.equal(compared.idealXi, null);
assert.ok(compared.sections.length >= 4);
const ids = compared.sections.map((s) => s.id);
assert.ok(ids.includes("general"));
assert.ok(ids.includes("attack"));
assert.ok(ids.includes("passing"));
assert.ok(ids.includes("defense"));
assert.ok(ids.includes("other"));

const gf = compared.sections
  .flatMap((s) => s.metrics)
  .find((m) => m.key === "gf_avg");
assert.ok(gf);
assert.equal(betterSide(gf.home, gf.away, gf.better), "home");

const ga = compared.sections
  .flatMap((s) => s.metrics)
  .find((m) => m.key === "ga_avg");
assert.ok(ga);
assert.equal(betterSide(ga.home, ga.away, ga.better), "home");

const yellow = compared.sections
  .flatMap((s) => s.metrics)
  .find((m) => m.key === "yellow");
assert.ok(yellow);
assert.equal(betterSide(yellow.home, yellow.away, yellow.better), "home");

assert.equal(formatCompareValue(1.456, null, 2, "%"), "1.46%");
assert.equal(formatCompareValue(null, "5-2-3"), "5-2-3");

const empty = buildTeamFullCompare({
  matchId: 1,
  home: {
    teamId: 1,
    teamName: "A",
    logoUrl: null,
    leagueName: null,
    seasonYear: null,
  },
  away: {
    teamId: 2,
    teamName: "B",
    logoUrl: null,
    leagueName: null,
    seasonYear: null,
  },
  homeStats: {
    form: null,
    stats: null,
    performance: null,
    winiqRating: null,
    standingRank: null,
    squad: null,
  },
  awayStats: {
    form: null,
    stats: null,
    performance: null,
    winiqRating: null,
    standingRank: null,
    squad: null,
  },
});
assert.equal(empty.hasData, false);
assert.equal(empty.sections.length, 0);
assert.equal(empty.idealXi, null);

console.log("team-full-compare.selftest: ok");
