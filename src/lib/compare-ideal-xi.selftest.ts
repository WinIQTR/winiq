import assert from "node:assert/strict";

import {
  buildCompareIdealXiBundle,
  enrichXiPlayer,
  formTrendFromRatings,
  groupXiByPitchRows,
} from "@/lib/compare-ideal-xi-shared";
import type { TeamHubXiBundle, TeamHubXiSlot } from "@/lib/team-hub-shared";

assert.deepEqual(formTrendFromRatings([]), { trend: null, sampleSize: 0 });
assert.deepEqual(formTrendFromRatings([7.1, 6.9, 7.0, 6.8, 6.7]), {
  trend: null,
  sampleSize: 5,
});

// Rising: last3 avg 7.5 vs previous3 avg 6.5 → +1.0
assert.equal(
  formTrendFromRatings([7.6, 7.5, 7.4, 6.6, 6.5, 6.4]).trend,
  "up",
);

// Falling
assert.equal(
  formTrendFromRatings([6.2, 6.1, 6.0, 7.2, 7.1, 7.0]).trend,
  "down",
);

// Steady (delta within ±0.25)
assert.equal(
  formTrendFromRatings([7.0, 7.0, 7.0, 6.95, 6.95, 6.95]).trend,
  "steady",
);

const slot = (partial: Partial<TeamHubXiSlot> & Pick<TeamHubXiSlot, "playerId" | "name">): TeamHubXiSlot => ({
  photoUrl: null,
  position: "FORWARD",
  detailedPosition: null,
  shirtNumber: 9,
  starter: true,
  captain: false,
  averageRating: 7.6,
  starts: 10,
  minutes: 900,
  goals: 12,
  assists: 2,
  injured: false,
  ...partial,
});

const star = enrichXiPlayer(slot({ playerId: 1, name: "Star" }), [
  7.8, 7.7, 7.6, 7.0, 6.9, 6.8,
]);
assert.equal(star.star, true);
assert.equal(star.formTrend, "up");
assert.equal(star.averageRating, 7.6);

const plain = enrichXiPlayer(
  slot({
    playerId: 2,
    name: "Plain",
    averageRating: 6.8,
    goals: 1,
    assists: 0,
  }),
  [6.8],
);
assert.equal(plain.star, false);
assert.equal(plain.formTrend, null);
assert.equal(plain.formSampleSize, 1);

function xiBundle(starters: TeamHubXiSlot[]): TeamHubXiBundle {
  return {
    source: "season",
    formation: "1-4-3-3*",
    matchId: null,
    kickoffAt: null,
    starters,
    bench: [],
  };
}

const eleven: TeamHubXiSlot[] = [
  slot({ playerId: 1, name: "GK", position: "GOALKEEPER", averageRating: 7.0, goals: 0 }),
  slot({ playerId: 2, name: "D1", position: "DEFENDER", averageRating: 6.9, goals: 0 }),
  slot({ playerId: 3, name: "D2", position: "DEFENDER", averageRating: 6.8, goals: 0 }),
  slot({ playerId: 4, name: "D3", position: "DEFENDER", averageRating: 6.7, goals: 0 }),
  slot({ playerId: 5, name: "D4", position: "DEFENDER", averageRating: 6.6, goals: 0 }),
  slot({ playerId: 6, name: "M1", position: "MIDFIELDER", averageRating: 7.2, goals: 2 }),
  slot({ playerId: 7, name: "M2", position: "MIDFIELDER", averageRating: 7.1, goals: 1 }),
  slot({ playerId: 8, name: "M3", position: "MIDFIELDER", averageRating: 7.0, goals: 1 }),
  slot({ playerId: 9, name: "F1", position: "FORWARD", averageRating: 7.8, goals: 11 }),
  slot({ playerId: 10, name: "F2", position: "FORWARD", averageRating: 7.3, goals: 5 }),
  slot({ playerId: 11, name: "F3", position: "FORWARD", averageRating: 7.1, goals: 4 }),
];

const ratings = new Map<number, number[]>([
  [9, [7.9, 7.8, 7.7, 7.0, 6.9, 6.8]],
]);

const bundle = buildCompareIdealXiBundle({
  home: {
    teamId: 1,
    teamName: "Home",
    logoUrl: null,
    xi: xiBundle(eleven),
    ratingsByPlayerId: ratings,
  },
  away: {
    teamId: 2,
    teamName: "Away",
    logoUrl: null,
    xi: null,
  },
});

assert.equal(bundle.hasData, true);
assert.equal(bundle.home.starters.length, 11);
assert.equal(bundle.away.starters.length, 0);
assert.equal(bundle.home.source, "season");
const f1 = bundle.home.starters.find((p) => p.playerId === 9);
assert.ok(f1);
assert.equal(f1.star, true);
assert.equal(f1.formTrend, "up");

const rows = groupXiByPitchRows(bundle.home.starters);
assert.equal(rows[0]?.position, "FORWARD");
assert.equal(rows[rows.length - 1]?.position, "GOALKEEPER");

const empty = buildCompareIdealXiBundle({
  home: { teamId: 1, teamName: "H", logoUrl: null, xi: null },
  away: { teamId: 2, teamName: "A", logoUrl: null, xi: null },
});
assert.equal(empty.hasData, false);

console.log("compare-ideal-xi.selftest: ok");
