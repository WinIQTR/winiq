import assert from "node:assert/strict";

import { groupSpecialListByMatchOdds } from "@/lib/special-list-match-groups";
import type { SpecialListCandidate } from "@/lib/special-list-shared";

function cand(
  matchId: number,
  marketKey: string,
  fairOdds: number,
  probability = 70,
): SpecialListCandidate {
  return {
    marketKey,
    marketLabel: marketKey,
    selection: "X",
    probability,
    fairOdds,
    prediction: {
      matchId,
      kickoffAt: new Date("2026-12-01T20:00:00.000Z"),
      leagueName: "Test",
      homeTeam: "Home",
      awayTeam: "Away",
      homeTeamLogo: null,
      awayTeamLogo: null,
    } as SpecialListCandidate["prediction"],
  };
}

function run() {
  // Pre-sorted by model % desc (caller / sortSpecialCandidates default).
  const groups = groupSpecialListByMatchOdds([
    cand(1, "A", 1.2, 90),
    cand(1, "C", 1.4, 80),
    cand(1, "B", 1.9, 60),
    cand(2, "E", 1.5, 75),
    cand(2, "D", 2.5, 55),
  ]);

  assert.equal(groups.length, 2);
  // First appearance order preserved: match 1 before match 2.
  assert.equal(groups[0]!.matchId, 1);
  // Featured = first caller row for the match (highest model % after sort).
  assert.equal(groups[0]!.featured.marketKey, "A");
  assert.deepEqual(
    groups[0]!.rest.map((row) => row.marketKey),
    ["C", "B"],
  );

  assert.equal(groups[1]!.matchId, 2);
  assert.equal(groups[1]!.featured.marketKey, "E");
  assert.equal(groups[1]!.rest.length, 1);
  assert.equal(groups[1]!.rest[0]!.marketKey, "D");

  // Input order wins: match 2 appears first even with lower model %.
  const reordered = groupSpecialListByMatchOdds([
    cand(2, "D", 2.5, 55),
    cand(1, "A", 1.2, 90),
    cand(2, "E", 1.5, 75),
  ]);
  assert.equal(reordered[0]!.matchId, 2);
  assert.equal(reordered[0]!.featured.marketKey, "D");
  assert.deepEqual(
    reordered[0]!.rest.map((row) => row.marketKey),
    ["E"],
  );
  assert.equal(reordered[1]!.matchId, 1);

  console.log("special-list-match-groups.selftest: ok");
}

run();
