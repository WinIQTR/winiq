import {
  CONSERVATIVE_EVAL_PRESET,
  doubleChanceProbabilities,
  filterByEvalFilter,
  inferEvalOutcome,
  passesEvalFilter,
  PUBLISH_EVAL_PRESET,
} from "@/lib/eval-filter";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(inferEvalOutcome("Home") === "1", "home → 1");
assert(inferEvalOutcome("DRAW") === "X", "draw → X");
assert(inferEvalOutcome("1X") === "1X", "1X keeps");
assert(inferEvalOutcome("Over 2.5") === null, "non-1X2 → null");

assert(
  passesEvalFilter({ odds: 1.45, probability: 62 }, PUBLISH_EVAL_PRESET),
  "publish accepts mid odds + 62%",
);
assert(
  !passesEvalFilter({ odds: 1.05, probability: 80 }, PUBLISH_EVAL_PRESET),
  "publish rejects ≤1.10 floor",
);
assert(
  !passesEvalFilter({ odds: 1.5, probability: 50 }, PUBLISH_EVAL_PRESET),
  "publish rejects below 55%",
);

assert(
  passesEvalFilter(
    { odds: 1.2, probability: 70 },
    { minOdds: 1.2, minOddsInclusive: true, minProbability: 60 },
  ),
  "inclusive min allows exact band edge",
);
assert(
  !passesEvalFilter(
    { odds: 1.2, probability: 70 },
    { minOdds: 1.2, minOddsInclusive: false, minProbability: 60 },
  ),
  "exclusive min rejects exact edge",
);

assert(
  passesEvalFilter(
    { outcome: "1", odds: 1.55, probability: 65 },
    { ...CONSERVATIVE_EVAL_PRESET, outcome: "1X" },
  ),
  "1X filter accepts home",
);
assert(
  !passesEvalFilter(
    { outcome: "2", odds: 1.55, probability: 65 },
    { ...CONSERVATIVE_EVAL_PRESET, outcome: "1X" },
  ),
  "1X filter rejects away",
);

const dc = doubleChanceProbabilities(40, 30, 30);
assert(Math.abs(dc.oneX - 70) < 1e-9, "1X = H+D");
assert(Math.abs(dc.xTwo - 60) < 1e-9, "X2 = D+A");

const filtered = filterByEvalFilter(
  [
    { odds: 1.3, probability: 70 },
    { odds: 2.4, probability: 48 },
  ],
  PUBLISH_EVAL_PRESET,
);
assert(filtered.length === 1 && filtered[0]!.odds === 1.3, "filterBy keeps one");

console.log("eval-filter.selftest: ok");
