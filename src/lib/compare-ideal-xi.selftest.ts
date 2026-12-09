import assert from "node:assert/strict";

import {
  applyInjuryReplacements,
  assignPitchRoles,
  buildCompareIdealXiBundle,
  classifyPitchLineKinds,
  enrichXiPlayer,
  formTrendFromRatings,
  groupXiByHorizontalColumns,
  groupXiByPitchRows,
  parseFormationLineSizes,
  pitchRoleInLine,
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

assert.deepEqual(parseFormationLineSizes("4-2-3-1"), [1, 4, 2, 3, 1]);
assert.deepEqual(parseFormationLineSizes("4-3-3"), [1, 4, 3, 3]);
assert.deepEqual(parseFormationLineSizes("1-4-3-3*"), [1, 4, 3, 3]);
assert.deepEqual(parseFormationLineSizes(null), [1, 4, 3, 3]);

const slot = (
  partial: Partial<TeamHubXiSlot> & Pick<TeamHubXiSlot, "playerId" | "name">,
): TeamHubXiSlot => ({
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
assert.equal(star.isReplacement, false);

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

function xiBundle(
  starters: TeamHubXiSlot[],
  bench: TeamHubXiSlot[] = [],
  formation = "4-2-3-1",
): TeamHubXiBundle {
  return {
    source: "season",
    formation,
    matchId: null,
    kickoffAt: null,
    starters,
    bench,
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
  slot({ playerId: 9, name: "M4", position: "MIDFIELDER", averageRating: 6.9, goals: 1 }),
  slot({ playerId: 10, name: "M5", position: "MIDFIELDER", averageRating: 6.8, goals: 0 }),
  slot({ playerId: 11, name: "F1", position: "FORWARD", averageRating: 7.8, goals: 11 }),
];

const ratings = new Map<number, number[]>([
  [11, [7.9, 7.8, 7.7, 7.0, 6.9, 6.8]],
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
const f1 = bundle.home.starters.find((p) => p.playerId === 11);
assert.ok(f1);
assert.equal(f1.star, true);
assert.equal(f1.formTrend, "up");

const columns = groupXiByHorizontalColumns(
  bundle.home.starters,
  bundle.home.formation,
);
assert.equal(columns.length, 5, "4-2-3-1 → GK + 4 lines");
assert.equal(columns[0]?.players.length, 1, "GK column");
assert.equal(columns[1]?.players.length, 4, "back four");
assert.equal(columns[2]?.players.length, 2, "double pivot");
assert.equal(columns[3]?.players.length, 3, "am line");
assert.equal(columns[4]?.players.length, 1, "striker");
assert.equal(columns[0]?.players[0]?.position, "GOALKEEPER");

assert.deepEqual(classifyPitchLineKinds(5), [
  "gk",
  "def",
  "mid-def",
  "mid-att",
  "att",
]);
assert.deepEqual(classifyPitchLineKinds(4), ["gk", "def", "mid", "att"]);
assert.equal(pitchRoleInLine("gk", 0, 1), "GK");
assert.equal(pitchRoleInLine("def", 0, 4), "LB");
assert.equal(pitchRoleInLine("def", 1, 4), "CB");
assert.equal(pitchRoleInLine("def", 3, 4), "RB");
assert.equal(pitchRoleInLine("mid-def", 0, 2), "CDM");
assert.equal(pitchRoleInLine("mid-att", 0, 3), "LW");
assert.equal(pitchRoleInLine("mid-att", 1, 3), "CAM");
assert.equal(pitchRoleInLine("mid-att", 2, 3), "RW");
assert.equal(pitchRoleInLine("att", 0, 1), "ST");

const roles4231 = assignPitchRoles(columns);
assert.equal(roles4231[0]?.roles[0]?.abbrev, "GK");
assert.deepEqual(
  roles4231[1]?.roles.map((r) => r.abbrev),
  ["LB", "CB", "CB", "RB"],
);
assert.deepEqual(
  roles4231[2]?.roles.map((r) => r.abbrev),
  ["CDM", "CDM"],
);
assert.deepEqual(
  roles4231[3]?.roles.map((r) => r.abbrev),
  ["LW", "CAM", "RW"],
);
assert.equal(roles4231[4]?.roles[0]?.abbrev, "ST");
assert.equal(roles4231[0]?.roles[0]?.fullEn, "Goalkeeper");
assert.equal(roles4231[3]?.roles[1]?.fullEn, "Attacking Midfield");

const rows = groupXiByPitchRows(bundle.home.starters);
assert.equal(rows[0]?.position, "FORWARD");
assert.equal(rows[rows.length - 1]?.position, "GOALKEEPER");

// Injury → best healthy same-position bench alternative on pitch
const injuredXi = eleven.map((p) =>
  p.playerId === 11 ? { ...p, injured: true } : p,
);
const benchAlt = slot({
  playerId: 20,
  name: "Backup ST",
  position: "FORWARD",
  averageRating: 7.1,
  goals: 4,
  assists: 1,
  injured: false,
  starter: false,
});
const replaced = applyInjuryReplacements(injuredXi, [benchAlt]);
const stSlot = replaced.find((r) => r.isReplacement);
assert.ok(stSlot);
assert.equal(stSlot.slot.playerId, 20);
assert.equal(stSlot.replacedInjuredName, "F1");
assert.equal(stSlot.slot.injured, false);

const injuredBundle = buildCompareIdealXiBundle({
  home: {
    teamId: 1,
    teamName: "Home",
    logoUrl: null,
    xi: xiBundle(injuredXi, [benchAlt], "4-3-3"),
  },
  away: { teamId: 2, teamName: "Away", logoUrl: null, xi: null },
});
const onPitch = injuredBundle.home.starters.find((p) => p.playerId === 20);
assert.ok(onPitch);
assert.equal(onPitch.isReplacement, true);
assert.equal(onPitch.replacedInjuredName, "F1");
assert.equal(onPitch.injured, false);
assert.equal(
  injuredBundle.home.starters.some((p) => p.playerId === 11),
  false,
  "injured starter not left on pitch when replacement exists",
);

// No healthy alt → injured stays, sakat flag
const noAlt = applyInjuryReplacements(injuredXi, []);
const stuck = noAlt.find((r) => r.slot.playerId === 11);
assert.ok(stuck);
assert.equal(stuck.slot.injured, true);
assert.equal(stuck.isReplacement, false);

// Grid placement (API-Football row:col) left→right defense→attack
const gridEleven = eleven.map((p, i) => {
  const grids = [
    "1:1",
    "2:1",
    "2:2",
    "2:3",
    "2:4",
    "3:1",
    "3:2",
    "4:1",
    "4:2",
    "4:3",
    "5:1",
  ];
  return {
    ...p,
    detailedPosition: grids[i]!,
  };
});
const gridPlayers = gridEleven.map((s) => enrichXiPlayer(s));
const gridCols = groupXiByHorizontalColumns(gridPlayers, "4-2-3-1");
assert.equal(gridCols.length, 5);
assert.equal(gridCols[0]?.players[0]?.playerId, 1);
assert.equal(gridCols[4]?.players[0]?.playerId, 11);
const gridRoles = assignPitchRoles(gridCols);
assert.equal(gridRoles[0]?.roles[0]?.abbrev, "GK");
assert.equal(gridRoles[4]?.roles[0]?.abbrev, "ST");
assert.deepEqual(
  gridRoles[1]?.roles.map((r) => r.abbrev),
  ["LB", "CB", "CB", "RB"],
);

const eleven433: TeamHubXiSlot[] = [
  slot({ playerId: 1, name: "GK", position: "GOALKEEPER", averageRating: 7.0, goals: 0 }),
  slot({ playerId: 2, name: "D1", position: "DEFENDER", averageRating: 6.9, goals: 0 }),
  slot({ playerId: 3, name: "D2", position: "DEFENDER", averageRating: 6.8, goals: 0 }),
  slot({ playerId: 4, name: "D3", position: "DEFENDER", averageRating: 6.7, goals: 0 }),
  slot({ playerId: 5, name: "D4", position: "DEFENDER", averageRating: 6.6, goals: 0 }),
  slot({ playerId: 6, name: "M1", position: "MIDFIELDER", averageRating: 7.2, goals: 2 }),
  slot({ playerId: 7, name: "M2", position: "MIDFIELDER", averageRating: 7.1, goals: 1 }),
  slot({ playerId: 8, name: "M3", position: "MIDFIELDER", averageRating: 7.0, goals: 1 }),
  slot({ playerId: 9, name: "F1", position: "FORWARD", averageRating: 7.5, goals: 8 }),
  slot({ playerId: 10, name: "F2", position: "FORWARD", averageRating: 7.4, goals: 7 }),
  slot({ playerId: 11, name: "F3", position: "FORWARD", averageRating: 7.8, goals: 11 }),
];
const cols433 = groupXiByHorizontalColumns(
  eleven433.map((s) => enrichXiPlayer(s)),
  "4-3-3",
);
const roles433 = assignPitchRoles(cols433);
assert.equal(roles433.length, 4);
assert.deepEqual(
  roles433[2]?.roles.map((r) => r.abbrev),
  ["CM", "CM", "CM"],
);
assert.deepEqual(
  roles433[3]?.roles.map((r) => r.abbrev),
  ["LW", "ST", "RW"],
);

const empty = buildCompareIdealXiBundle({
  home: { teamId: 1, teamName: "H", logoUrl: null, xi: null },
  away: { teamId: 2, teamName: "A", logoUrl: null, xi: null },
});
assert.equal(empty.hasData, false);

console.log("compare-ideal-xi.selftest: ok");
