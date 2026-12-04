import assert from "node:assert/strict";

import { averageSamples, buildFppDiffFeatures } from "./build-diff-features";
import type { TeamLast10Averages } from "./types";

function run() {
  assert.equal(averageSamples([]), null);
  assert.equal(averageSamples([2, 4, 6]), 4);

  const home: TeamLast10Averages = {
    teamId: 1,
    matchesUsed: 10,
    goalsFor: 1.8,
    shots: 14,
    shotsOnTarget: 5.5,
    possession: 58,
    corners: 5.2,
    fouls: 11,
    dataQualityScore: 100,
  };

  const away: TeamLast10Averages = {
    teamId: 2,
    matchesUsed: 10,
    goalsFor: 1.1,
    shots: 10,
    shotsOnTarget: 3.5,
    possession: 45,
    corners: 4,
    fouls: 13,
    dataQualityScore: 100,
  };

  const homeDiffs = buildFppDiffFeatures(home, away);
  const awayDiffs = buildFppDiffFeatures(away, home);

  const homeShots = homeDiffs.find((d) => d.key === "fpp_l10_shots_diff");
  assert.ok(homeShots);
  assert.equal(homeShots!.rawValue, 4);
  assert.equal(homeShots!.dataQualityScore, 100);

  const awayShots = awayDiffs.find((d) => d.key === "fpp_l10_shots_diff");
  assert.equal(awayShots!.rawValue, -4);

  const homePoss = homeDiffs.find((d) => d.key === "fpp_l10_possession_diff");
  assert.equal(homePoss!.rawValue, 13);

  const incomplete: TeamLast10Averages = {
    ...away,
    shots: null,
    dataQualityScore: 40,
  };
  const sparse = buildFppDiffFeatures(home, incomplete);
  const sparseShots = sparse.find((d) => d.key === "fpp_l10_shots_diff");
  assert.equal(sparseShots!.rawValue, null);
  assert.equal(sparseShots!.dataQualityScore, 0);

  assert.equal(homeDiffs.length, 6);
  console.log("fpp-diff selftest OK");
}

run();
