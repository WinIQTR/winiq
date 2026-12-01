import assert from "node:assert/strict";

import {
  MATCH_DATA_UNAVAILABLE,
  normalizeDisplayProbabilities,
} from "@/lib/match-data-panel-shared";

function run() {
  assert.equal(MATCH_DATA_UNAVAILABLE, "Data not available");

  const ok = normalizeDisplayProbabilities(40, 30, 30);
  assert.equal(ok.sum, 100);
  assert.ok(Math.abs(ok.home + ok.draw + ok.away - 100) < 0.05);

  const unscaled = normalizeDisplayProbabilities(0.5, 0.3, 0.2);
  assert.equal(unscaled.sum, 100);
  assert.ok(unscaled.home > unscaled.draw);

  const empty = normalizeDisplayProbabilities(0, 0, 0);
  assert.equal(empty.sum, 0);
  assert.equal(empty.home, 0);

  const negative = normalizeDisplayProbabilities(-5, 50, 50);
  assert.equal(negative.sum, 100);

  console.log("match-data-panel.selftest: ok");
}

run();
