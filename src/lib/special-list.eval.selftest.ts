import {
  applySpecialChipFilters,
  specialChipsToEvalFilter,
} from "@/lib/special-list-chips";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const rows = [
  { matchId: 1, probability: 70, fairOdds: 1.35 },
  { matchId: 2, probability: 48, fairOdds: 1.8 },
  { matchId: 3, probability: 62, fairOdds: 1.05 },
];

const floorOnly = applySpecialChipFilters(rows, {});
assert(floorOnly.length === 2, "floor drops ≤1.10");
assert(
  floorOnly.every((item) => item.fairOdds > 1.1),
  "remaining above floor",
);

const withProb = applySpecialChipFilters(rows, { probMin: 60 });
assert(withProb.length === 1 && withProb[0]!.fairOdds === 1.35, "prob chip");

const band = applySpecialChipFilters(rows, { oddsBand: "120_160" });
assert(band.length === 1 && band[0]!.fairOdds === 1.35, "odds band chip");

const mapped = specialChipsToEvalFilter({ oddsBand: "120_160", probMin: 60 });
assert(mapped.minOdds === 1.2 && mapped.minOddsInclusive === true, "band maps inclusive min");
assert(mapped.maxOdds === 1.6 && mapped.maxOddsInclusive === false, "band maps exclusive max");
assert(mapped.minProbability === 60, "prob maps");

console.log("special-list.eval.selftest: ok");
