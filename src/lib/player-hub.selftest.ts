import assert from "node:assert/strict";

import { buildSeasonStatsRadar, playerHubPath } from "@/lib/player-hub-shared";

function run() {
  assert.equal(playerHubPath(42), "/member/players/42");

  assert.deepEqual(buildSeasonStatsRadar(null), []);

  const thin = buildSeasonStatsRadar({
    minutes: 45,
    shots: 2,
    shotsOnTarget: 1,
    passAccuracy: 80,
    keyPasses: 1,
    successfulDribbles: 1,
    dribbleAttempts: 2,
    duels: 4,
    duelsWon: 2,
    tackles: 1,
    yellowCards: 0,
    redCards: 0,
    goals: 0,
    assists: 0,
  });
  assert.equal(thin.length, 0, "thin sample must not invent a radar");

  const rich = buildSeasonStatsRadar({
    minutes: 900,
    shots: 40,
    shotsOnTarget: 18,
    passAccuracy: 84,
    keyPasses: 22,
    successfulDribbles: 18,
    dribbleAttempts: 30,
    duels: 80,
    duelsWon: 48,
    tackles: 25,
    yellowCards: 3,
    redCards: 0,
    goals: 8,
    assists: 4,
  });
  assert.ok(rich.length >= 3, "rich season should yield a radar");
  for (const axis of rich) {
    assert.ok(axis.value >= 0 && axis.value <= 100, `${axis.key} out of range`);
    assert.ok(!/pace|shooting|skill|fifa/i.test(axis.labelEn), "no fake FIFA labels");
  }

  console.log("player-hub.selftest: ok");
}

run();
