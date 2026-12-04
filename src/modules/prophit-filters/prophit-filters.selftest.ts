import assert from "node:assert/strict";

import {
  bestDoubleChancePick,
  buildValueWhyDrivers,
  DEFAULT_PROPHIT_FILTER,
  outcomeForMarketMode,
  passesProphitFilter,
  prophitStateToEvalFilter,
} from "./index";

function run() {
  const banded = {
    ...DEFAULT_PROPHIT_FILTER,
    oddsBand: "o150_179" as const,
    probFloor: 60 as const,
  };
  const evalShape = prophitStateToEvalFilter(banded);
  assert.equal(evalShape.minOdds, 1.5);
  assert.equal(evalShape.maxOdds, 1.79);
  assert.equal(evalShape.minProbability, 60);

  assert.equal(
    passesProphitFilter({ odds: 1.65, probability: 72 }, banded),
    true,
  );
  assert.equal(
    passesProphitFilter({ odds: 2.1, probability: 72 }, banded),
    false,
  );
  assert.equal(
    passesProphitFilter({ odds: 1.65, probability: 55 }, banded),
    false,
  );
  assert.equal(
    passesProphitFilter({ odds: 1.2, probability: 80 }, DEFAULT_PROPHIT_FILTER),
    true,
  );

  const best = bestDoubleChancePick(55, 25, 20);
  assert.equal(best.key, "1X");
  assert.ok(best.probability > 55);

  const dc = outcomeForMarketMode("1", "double_chance", {
    home: 48,
    draw: 28,
    away: 24,
  });
  assert.equal(dc.selection, "1X");
  assert.equal(dc.outcome, "1X");
  assert.ok((dc.probability ?? 0) >= 70);

  const why = buildValueWhyDrivers({
    market: "Match result",
    selection: "1",
    expectedValue: 12,
    marketEdge: 5,
    confidenceScore: 80,
    modelOdds: 1.8,
    bestOdds: 2.1,
  });
  assert.ok(why.length >= 2);
  assert.ok(why.some((d) => d.key === "ev"));

  console.log("prophit-filters selftest OK");
}

run();
