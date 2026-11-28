import {
  countMarginalResults,
  MARGINAL_GD_THRESHOLD,
} from "@/lib/team-form-margin";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(MARGINAL_GD_THRESHOLD === 2, "threshold is |GD|≥2");

const results = ["W", "W", "D", "L", "W"] as const;
const gds = [3, 1, 0, -2, 2];

assert(
  countMarginalResults([...results], gds, "win") === 2,
  "two convincing wins (3 and 2; 1-goal win excluded)",
);
assert(
  countMarginalResults([...results], gds, "loss") === 1,
  "one heavy loss",
);
assert(
  countMarginalResults([...results], gds, "any") === 3,
  "any marginal = wins + losses",
);
assert(
  countMarginalResults(["W", "W"], [1, 1], "win") === 0,
  "narrow wins do not count",
);
assert(countMarginalResults(null, null, "win") === 0, "null safe");

console.log("team-recent-form.selftest: ok");
