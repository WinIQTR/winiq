/**
 * Self-test: Ranked Probability Score (penaltyblog-compatible).
 * Run: npx tsx src/modules/prediction-audit/rps.selftest.ts
 */

import assert from "node:assert/strict";

import {
  UNIFORM_ONE_THIRD_RPS,
  computeNaiveBaselines,
  rankedProbabilityScore,
  rankedProbabilityScore1X2,
  type SettledOneXTwoRow,
} from "@/modules/prediction-audit";

// Classic example: confident correct home → low RPS
const confidentHome = rankedProbabilityScore([0.8, 0.1, 0.1], 0);
assert.ok(confidentHome < 0.05);

// Confident wrong → higher RPS
const confidentWrong = rankedProbabilityScore([0.8, 0.1, 0.1], 2);
assert.ok(confidentWrong > confidentHome);

// Ordered RPS is NOT outcome-symmetric under uniform probs
const uHome = rankedProbabilityScore1X2(1 / 3, 1 / 3, 1 / 3, "1");
const uDraw = rankedProbabilityScore1X2(1 / 3, 1 / 3, 1 / 3, "X");
const uAway = rankedProbabilityScore1X2(1 / 3, 1 / 3, 1 / 3, "2");
assert.ok(Math.abs(uHome - uAway) < 1e-12);
assert.ok(uDraw < uHome);
assert.ok(Math.abs(UNIFORM_ONE_THIRD_RPS - (uHome + uDraw + uAway) / 3) < 1e-12);

const rows: SettledOneXTwoRow[] = [
  {
    fixtureId: "1",
    kickoffAt: new Date("2024-03-01T15:00:00Z"),
    leagueKey: "test",
    leagueName: "Test",
    homeTeam: "A",
    awayTeam: "B",
    homeScore: 2,
    awayScore: 0,
    result: "1",
    pHome: 0.7,
    pDraw: 0.2,
    pAway: 0.1,
    pick: "1",
    pickCorrect: true,
    modelVersion: "t",
    pickWrittenAt: new Date("2024-03-01T12:00:00Z"),
    firstSeenAt: new Date("2024-03-01T12:00:00Z"),
  },
];

const baselines = computeNaiveBaselines(rows);
assert.equal(baselines.matches, 1);
assert.ok(baselines.modelRps != null);
assert.ok(baselines.modelRps! < baselines.uniformRps);
assert.ok((baselines.rpsImprovementVsUniform ?? -1) > 0);

console.log("rps.selftest: ok");
