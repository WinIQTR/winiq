import assert from "node:assert/strict";

import {
  buildDeepMatchCompare,
  physicalScore,
  playerStatsSkill,
  toDeepCompareListBadge,
  type DeepComparePlayerInput,
  type DeepCompareSideInput,
} from "@/lib/deep-match-compare-shared";
import { fineFieldsFromTeamSeasonPayload } from "@/lib/team-season-payload";

function player(
  partial: Partial<DeepComparePlayerInput> &
    Pick<DeepComparePlayerInput, "playerId" | "name" | "position">,
): DeepComparePlayerInput {
  return {
    photoUrl: null,
    detailedPosition: null,
    shirtNumber: null,
    starts: 10,
    minutes: 900,
    averageRating: 7.1,
    goals: 2,
    assists: 1,
    injured: false,
    appearances: 12,
    shots: 20,
    shotsOnTarget: 8,
    passes: 400,
    passAccuracy: 82,
    keyPasses: 10,
    successfulDribbles: 8,
    dribbleAttempts: 14,
    duels: 40,
    duelsWon: 22,
    tackles: 18,
    interceptions: 12,
    yellowCards: 2,
    redCards: 0,
    heightCm: 180,
    weightKg: 75,
    ...partial,
  };
}

function side(
  teamId: number,
  teamName: string,
  players: DeepComparePlayerInput[],
): DeepCompareSideInput {
  return {
    teamId,
    teamName,
    logoUrl: null,
    players,
    xi: null,
    avgPossession: 52,
    avgShots: 12,
    avgXg: 1.4,
    goalsFor: 24,
    goalsAgainst: 18,
    played: 14,
    cleanSheet: 4,
    failedToScore: 2,
    squadRating: 7.05,
  };
}

function makeSquad(seed: number, ratingBoost = 0): DeepComparePlayerInput[] {
  const positions = [
    "GOALKEEPER",
    "DEFENDER",
    "DEFENDER",
    "DEFENDER",
    "DEFENDER",
    "MIDFIELDER",
    "MIDFIELDER",
    "MIDFIELDER",
    "FORWARD",
    "FORWARD",
    "FORWARD",
    "MIDFIELDER",
  ] as const;
  return positions.map((position, index) =>
    player({
      playerId: seed * 100 + index + 1,
      name: `P${seed}-${index + 1}`,
      position,
      averageRating: 6.6 + ratingBoost + index * 0.05,
      starts: 8 + (index % 4),
      appearances: 10 + (index % 5),
      goals: position === "FORWARD" ? 4 + ratingBoost : index % 3,
      assists: position === "MIDFIELDER" ? 3 : 1,
      heightCm: 170 + (index % 10) * 2,
      weightKg: 68 + (index % 8),
    }),
  );
}

assert.equal(physicalScore(null, 70), null);
assert.equal(physicalScore(180, null), null);
assert.ok((physicalScore(185, 80) ?? 0) > 40);

const skill = playerStatsSkill(player({ playerId: 1, name: "A", position: "FORWARD", goals: 12, assists: 5, averageRating: 7.8 }));
assert.ok(skill > 60);

const thin = buildDeepMatchCompare(
  side(1, "Home", makeSquad(1).slice(0, 3)),
  side(2, "Away", makeSquad(2)),
);
assert.equal(thin.active, false);
assert.equal(toDeepCompareListBadge(thin), null);

const active = buildDeepMatchCompare(
  side(1, "Home FC", makeSquad(1, 0.4)),
  side(2, "Away FC", makeSquad(2, 0)),
);
assert.equal(active.active, true);
assert.ok(active.home && active.away);
assert.ok(active.matchups.length >= 8);
assert.ok(active.reasons.length >= 2);
assert.equal(active.badgeEn, "Deep compare");
const badge = toDeepCompareListBadge(active);
assert.ok(badge?.active);
assert.ok(badge?.scoreHome != null);

const fine = fineFieldsFromTeamSeasonPayload({
  fixtures: {
    played: { home: 7, away: 7, total: 14 },
    wins: { home: 4, away: 2, total: 6 },
    draws: { home: 1, away: 2, total: 3 },
    loses: { home: 2, away: 3, total: 5 },
  },
  goals: {
    for: { total: { home: 12, away: 8, total: 20 }, average: { total: "1.4" } },
    against: { total: { home: 6, away: 10, total: 16 }, average: { total: "1.1" } },
  },
  clean_sheet: { home: 3, away: 1, total: 4 },
  failed_to_score: { home: 1, away: 2, total: 3 },
  biggest: { streak: { wins: 3, draws: 1, loses: 2 }, wins: { home: "4-0", away: "3-1" } },
  penalty: { scored: { total: 2 }, missed: { total: 1 } },
  lineups: [
    { formation: "4-3-3", played: 8 },
    { formation: "4-2-3-1", played: 4 },
  ],
});
assert.ok(fine.some((f) => f.key === "played_ha"));
assert.ok(fine.some((f) => f.key === "formations"));
assert.ok(fine.some((f) => f.key === "biggest_win_h"));

console.log("deep-match-compare.selftest: ok");
