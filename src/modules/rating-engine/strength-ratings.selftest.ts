/**
 * Self-test: Pi / Massey / Colley / strength bridge (penaltyblog formula ports).
 * Run: npx tsx src/modules/rating-engine/strength-ratings.selftest.ts
 */

import assert from "node:assert/strict";

import { computeColleyRatings } from "./colley-rating";
import { computeMasseyRatings } from "./massey-rating";
import {
  computeChronologicalPi,
  diminishingError,
  piMatchProbabilities,
} from "./pi-rating";
import {
  applyStrengthToLambdas,
  strengthLambdaAdjustment,
} from "./strength-bridge";
import type { StrengthMatchInput } from "./strength-types";

const fixtures: StrengthMatchInput[] = [
  {
    matchId: 1,
    kickoffAt: new Date("2024-01-01"),
    homeTeamId: "A",
    awayTeamId: "B",
    homeScore: 3,
    awayScore: 0,
  },
  {
    matchId: 2,
    kickoffAt: new Date("2024-01-08"),
    homeTeamId: "A",
    awayTeamId: "C",
    homeScore: 2,
    awayScore: 1,
  },
  {
    matchId: 3,
    kickoffAt: new Date("2024-01-15"),
    homeTeamId: "B",
    awayTeamId: "C",
    homeScore: 1,
    awayScore: 1,
  },
  {
    matchId: 4,
    kickoffAt: new Date("2024-01-22"),
    homeTeamId: "C",
    awayTeamId: "A",
    homeScore: 0,
    awayScore: 2,
  },
  {
    matchId: 5,
    kickoffAt: new Date("2024-01-29"),
    homeTeamId: "B",
    awayTeamId: "A",
    homeScore: 0,
    awayScore: 1,
  },
];

// Pi diminishing error
assert.equal(diminishingError(0, 0.75), 0);
assert.ok(Math.abs(diminishingError(4, 0.75) - 4 / (1 + 0.75 * 4)) < 1e-12);

const pi = computeChronologicalPi(fixtures);
assert.equal(pi.preMatch.length, fixtures.length);
assert.ok((pi.table.byTeamId.get("A")?.rating ?? -99) > (pi.table.byTeamId.get("B")?.rating ?? 99));
assert.ok((pi.table.byTeamId.get("A")?.rating ?? -99) > (pi.table.byTeamId.get("C")?.rating ?? 99));

const probs = piMatchProbabilities(
  pi.table.byTeamId.get("A")!.homeRating!,
  pi.table.byTeamId.get("B")!.awayRating!,
);
assert.ok(probs.home > probs.away);
assert.ok(Math.abs(probs.home + probs.draw + probs.away - 1) < 1e-9);

const massey = computeMasseyRatings(fixtures);
assert.equal(massey.method, "massey");
assert.equal(massey.teams.length, 3);
assert.ok(massey.byTeamId.get("A")!.rating > massey.byTeamId.get("B")!.rating);
assert.ok(massey.byTeamId.get("A")!.offence != null);
assert.ok(massey.byTeamId.get("A")!.defence != null);

const colley = computeColleyRatings(fixtures);
assert.equal(colley.method, "colley");
assert.ok(colley.byTeamId.get("A")!.rating > colley.byTeamId.get("C")!.rating);
// Colley ratings typically cluster near 0.5
for (const team of colley.teams) {
  assert.ok(team.rating > 0 && team.rating < 1);
}

const adjustment = strengthLambdaAdjustment({
  table: massey,
  homeTeamId: "A",
  awayTeamId: "B",
});
assert.equal(adjustment.available, true);
assert.equal(adjustment.method, "massey");
assert.ok(adjustment.homeAttackMultiplier >= 0.82);
assert.ok(adjustment.homeAttackMultiplier <= 1.22);

const lambdas = applyStrengthToLambdas({
  homeLambda: 1.4,
  awayLambda: 1.1,
  adjustment,
});
assert.ok(lambdas.homeLambda > 0);
assert.ok(lambdas.awayLambda > 0);

console.log("strength-ratings.selftest: ok");
