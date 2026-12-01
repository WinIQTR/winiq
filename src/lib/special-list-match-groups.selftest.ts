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
  const groups = groupSpecialListByMatchOdds([
    cand(1, "A", 1.2, 90),
    cand(1, "B", 1.9, 60),
    cand(1, "C", 1.4, 80),
    cand(2, "D", 2.5, 55),
    cand(2, "E", 1.5, 75),
  ]);

  assert.equal(groups.length, 2);
  // Match 2 featured odds 2.5 > match 1 featured 1.9 → first
  assert.equal(groups[0]!.matchId, 2);
  assert.equal(groups[0]!.featured.marketKey, "D");
  assert.equal(groups[0]!.rest.length, 1);
  assert.equal(groups[0]!.rest[0]!.marketKey, "E");

  assert.equal(groups[1]!.matchId, 1);
  assert.equal(groups[1]!.featured.marketKey, "B");
  assert.deepEqual(
    groups[1]!.rest.map((row) => row.marketKey),
    ["C", "A"],
  );

  console.log("special-list-match-groups.selftest: ok");
}

run();
