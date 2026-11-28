import {
  buildGoalsMinusXgTip,
  summarizeTeamXgEfficiency,
} from "@/lib/team-xg-efficiency";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(summarizeTeamXgEfficiency([]) === null, "empty → null");
assert(
  summarizeTeamXgEfficiency([
    { goalsFor: 2, expectedGoals: 1.2 },
    { goalsFor: 1, expectedGoals: 0.8 },
    { goalsFor: 3, expectedGoals: 1.5 },
  ]) === null,
  "need ≥4 samples",
);

const over = summarizeTeamXgEfficiency([
  { goalsFor: 2, expectedGoals: 1.0 },
  { goalsFor: 2, expectedGoals: 1.1 },
  { goalsFor: 3, expectedGoals: 1.4 },
  { goalsFor: 1, expectedGoals: 0.9 },
]);
assert(over != null && over.matches === 4, "four samples");
assert(over!.goalsMinusXg > 0.25, "positive gap");

const tip = buildGoalsMinusXgTip("Beta", over, (s) => s);
assert(tip != null && /Beta score/.test(tip) && /more goals than xG/.test(tip), "over tip");

const under = summarizeTeamXgEfficiency([
  { goalsFor: 0, expectedGoals: 1.5 },
  { goalsFor: 1, expectedGoals: 1.8 },
  { goalsFor: 0, expectedGoals: 1.2 },
  { goalsFor: 1, expectedGoals: 1.6 },
]);
assert(
  buildGoalsMinusXgTip("Gamma", under, (s) => s)?.includes("fewer goals than xG") === true,
  "under tip",
);

assert(
  buildGoalsMinusXgTip(
    "Delta",
    summarizeTeamXgEfficiency([
      { goalsFor: 1, expectedGoals: 1.05 },
      { goalsFor: 1, expectedGoals: 0.95 },
      { goalsFor: 2, expectedGoals: 1.9 },
      { goalsFor: 1, expectedGoals: 1.1 },
    ]),
    (s) => s,
  ) === null,
  "tiny gap → null",
);

console.log("team-xg-efficiency.selftest: ok");
