import assert from "node:assert/strict";

import {
  buildFormWindow,
  buildGoalMinuteBins,
  buildH2hSummary,
  buildMomentumProxy,
  buildOddsBandPerformance,
  buildPairStatRows,
  buildStatAverages,
  compareKnowledgePools,
  resolveOddsContext,
  TEAM_KNOWLEDGE_POOL_VERSION,
} from "@/lib/team-knowledge-pool-shared";

function run() {
  assert.equal(TEAM_KNOWLEDGE_POOL_VERSION, "team-knowledge-pool@v1");

  const form = buildFormWindow(
    [
      { gf: 2, ga: 0, result: "W" },
      { gf: 1, ga: 1, result: "D" },
      { gf: 3, ga: 1, result: "W" },
      { gf: 0, ga: 2, result: "L" },
      { gf: 2, ga: 1, result: "W" },
    ],
    5,
  );
  assert.equal(form.n, 5);
  assert.equal(form.wins, 3);
  assert.equal(form.unbeatenStreak, 1);
  assert.ok(form.ppg != null && form.ppg > 1.5);

  const stats = buildStatAverages([
    { possession: 58, shots: 12, shotsOnTarget: 5, corners: 6, passes: 400 },
    { possession: 52, shots: 10, shotsOnTarget: 4, corners: 4, passes: 360 },
  ]);
  assert.equal(stats.sampleSize, 2);
  assert.equal(stats.avgPossession, 55);
  assert.equal(stats.avgPasses, 380);

  const bands = buildOddsBandPerformance([
    { decimalOdds: 1.4, won: true },
    { decimalOdds: 1.35, won: true },
    { decimalOdds: 1.45, won: false },
    { decimalOdds: 2.1, won: false },
  ]);
  const low = bands.find((b) => b.bandKey === "o110_149");
  assert.ok(low);
  assert.equal(low!.sampleSize, 3);
  assert.equal(low!.historicalWinPct, 66.7);

  const ctx = resolveOddsContext({ currentOdds: 1.4, bandRows: bands });
  assert.equal(ctx.bandKey, "o110_149");
  assert.ok(ctx.impliedWinPct != null && ctx.impliedWinPct > 70);
  assert.equal(ctx.historicalWinPct, 66.7);

  const h2h = buildH2hSummary([
    { teamGf: 2, teamGa: 1 },
    { teamGf: 0, teamGa: 0 },
    { teamGf: 1, teamGa: 3 },
  ]);
  assert.equal(h2h.wins, 1);
  assert.equal(h2h.draws, 1);
  assert.equal(h2h.losses, 1);

  const homeForm = buildFormWindow(
    Array.from({ length: 8 }, () => ({ gf: 2, ga: 0, result: "W" as const })),
  );
  const awayForm = buildFormWindow(
    Array.from({ length: 8 }, () => ({ gf: 0, ga: 2, result: "L" as const })),
  );
  const compared = compareKnowledgePools({
    homeForm,
    awayForm,
    homeStats: buildStatAverages([{ possession: 60, shots: 14, shotsOnTarget: 6 }]),
    awayStats: buildStatAverages([{ possession: 40, shots: 8, shotsOnTarget: 2 }]),
    homeH2h: h2h,
    awayH2h: null,
  });
  assert.ok(compared.unit != null && compared.unit > 0.5);

  const thin = compareKnowledgePools({
    homeForm: buildFormWindow([{ gf: 1, ga: 0, result: "W" }]),
    awayForm: buildFormWindow([{ gf: 0, ga: 1, result: "L" }]),
    homeStats: buildStatAverages([]),
    awayStats: buildStatAverages([]),
    homeH2h: null,
    awayH2h: null,
  });
  assert.equal(thin.unit, null);

  const bins = buildGoalMinuteBins(
    [
      { elapsed: 12, teamId: 1, type: "Goal" },
      { elapsed: 55, teamId: 2, type: "Goal" },
      { elapsed: 88, teamId: 1, type: "Goal" },
    ],
    1,
    2,
  );
  assert.equal(bins[0]!.homeGoals, 1);
  assert.equal(bins[3]!.awayGoals, 1);
  assert.equal(bins[5]!.homeGoals, 1);

  const momentum = buildMomentumProxy(
    [
      { elapsed: 10, teamId: 1, type: "Goal" },
      { elapsed: 40, teamId: 2, type: "Card", detail: "Yellow Card" },
      { elapsed: 70, teamId: 1, type: "Goal" },
    ],
    1,
    2,
  );
  assert.ok(momentum && momentum.length >= 3);

  const pairs = buildPairStatRows({
    home: { possession: 61, shots: 15, fouls: 8 },
    away: { possession: 39, shots: 7, fouls: 12 },
  });
  assert.ok(pairs.some((p) => p.key === "possession"));
  assert.ok(pairs.some((p) => p.key === "shots"));

  console.log("team-knowledge-pool.selftest: ok");
}

run();
