import assert from "node:assert/strict";

import {
  buildXiFromLineupPlayers,
  derivePlayStyle,
  deriveTeamSkill,
  isSquadStarPlayer,
  pickIdealXiFromSeason,
  scoreIdealXiCandidate,
  teamHubPath,
  type IdealXiCandidate,
} from "@/lib/team-hub-shared";

/**
 * Pure checks for team-hub market columns + Ideal XI / style helpers.
 * DB loader is exercised live via /member/teams/[id].
 */

function derive(input: {
  homeScore: number | null;
  awayScore: number | null;
  isHome: boolean;
}) {
  const { homeScore, awayScore, isHome } = input;
  if (homeScore == null || awayScore == null) {
    return { over25: null, btts: null, result: null as "G" | "B" | "M" | null };
  }
  const total = homeScore + awayScore;
  const gf = isHome ? homeScore : awayScore;
  const ga = isHome ? awayScore : homeScore;
  return {
    over25: (total > 2.5 ? "Ü" : "A") as "Ü" | "A",
    btts: (homeScore > 0 && awayScore > 0 ? "Var" : "Yok") as "Var" | "Yok",
    result: (gf > ga ? "G" : gf < ga ? "M" : "B") as "G" | "B" | "M",
  };
}

function candidate(
  partial: Partial<IdealXiCandidate> & Pick<IdealXiCandidate, "playerId" | "name" | "position">,
): IdealXiCandidate {
  return {
    photoUrl: null,
    detailedPosition: null,
    shirtNumber: null,
    starts: 10,
    minutes: 900,
    averageRating: 7,
    goals: 0,
    assists: 0,
    injured: false,
    ...partial,
  };
}

function run() {
  assert.equal(teamHubPath(65), "/member/teams/65");
  assert.equal(
    isSquadStarPlayer({ averageRating: 7.5, goals: 0, assists: 0 }),
    true,
  );
  assert.equal(
    isSquadStarPlayer({ averageRating: 7.4, goals: 6, assists: 4 }),
    true,
  );
  assert.equal(
    isSquadStarPlayer({ averageRating: 7.2, goals: 2, assists: 1 }),
    false,
  );

  assert.deepEqual(
    derive({ homeScore: 2, awayScore: 1, isHome: true }),
    { over25: "Ü", btts: "Var", result: "G" },
  );
  assert.deepEqual(
    derive({ homeScore: 0, awayScore: 1, isHome: true }),
    { over25: "A", btts: "Yok", result: "M" },
  );
  assert.deepEqual(
    derive({ homeScore: 1, awayScore: 1, isHome: false }),
    { over25: "A", btts: "Var", result: "B" },
  );
  assert.deepEqual(
    derive({ homeScore: null, awayScore: null, isHome: true }),
    { over25: null, btts: null, result: null },
  );

  const pool: IdealXiCandidate[] = [
    candidate({ playerId: 1, name: "GK", position: "GOALKEEPER", averageRating: 7.1 }),
    candidate({ playerId: 2, name: "D1", position: "DEFENDER", averageRating: 7.0 }),
    candidate({ playerId: 3, name: "D2", position: "DEFENDER", averageRating: 6.9 }),
    candidate({ playerId: 4, name: "D3", position: "DEFENDER", averageRating: 6.8 }),
    candidate({ playerId: 5, name: "D4", position: "DEFENDER", averageRating: 6.7 }),
    candidate({ playerId: 6, name: "M1", position: "MIDFIELDER", averageRating: 7.4 }),
    candidate({ playerId: 7, name: "M2", position: "MIDFIELDER", averageRating: 7.2 }),
    candidate({ playerId: 8, name: "M3", position: "MIDFIELDER", averageRating: 7.0 }),
    candidate({ playerId: 9, name: "F1", position: "FORWARD", averageRating: 7.6, goals: 12 }),
    candidate({ playerId: 10, name: "F2", position: "FORWARD", averageRating: 7.3, goals: 8 }),
    candidate({ playerId: 11, name: "F3", position: "FORWARD", averageRating: 7.1, goals: 5 }),
    candidate({
      playerId: 12,
      name: "BenchA",
      position: "MIDFIELDER",
      averageRating: 6.5,
      starts: 4,
    }),
    candidate({
      playerId: 13,
      name: "HurtStar",
      position: "FORWARD",
      averageRating: 8.2,
      injured: true,
      goals: 15,
    }),
  ];

  assert.ok(
    scoreIdealXiCandidate(pool[8]!) > scoreIdealXiCandidate(pool[11]!),
    "star forward outranks thin bench mid",
  );

  const xi = pickIdealXiFromSeason(pool);
  assert.equal(xi.source, "season");
  assert.equal(xi.starters.length, 11);
  assert.ok(xi.bench.length >= 1);
  assert.ok(
    xi.starters.every((s) => s.playerId !== 13) ||
      scoreIdealXiCandidate(pool.find((p) => p.playerId === 13)!) <
        scoreIdealXiCandidate(pool[8]!),
    "injury soft-penalty keeps healthy XI preferential when close",
  );
  assert.ok(!/fifa|ovr|pace/i.test(xi.formation ?? ""), "no FIFA formation labels");

  const lineupXi = buildXiFromLineupPlayers(
    pool.slice(0, 14).map((c, i) => ({
      ...c,
      starter: i < 11,
      captain: i === 0,
      position: c.position,
    })),
    {
      formation: "4-3-3",
      matchId: 99,
      kickoffAt: "2026-01-01T18:00:00.000Z",
    },
  );
  assert.ok(lineupXi);
  assert.equal(lineupXi!.source, "lineup");
  assert.equal(lineupXi!.starters.length, 11);
  assert.equal(lineupXi!.formation, "4-3-3");

  assert.equal(derivePlayStyle({
    gfPerGame: 0.8,
    gaPerGame: 0.9,
    possessionAvg: 45,
    shotsPerGame: 8,
    sampleSize: 3,
  }), null, "thin sample must hide style");

  const attacking = derivePlayStyle({
    gfPerGame: 2.1,
    gaPerGame: 1.4,
    possessionAvg: 58,
    shotsPerGame: 16,
    sampleSize: 10,
  });
  assert.equal(attacking?.labelEn, "Attacking");

  const defensive = derivePlayStyle({
    gfPerGame: 0.75,
    gaPerGame: 0.55,
    possessionAvg: 42,
    shotsPerGame: 8,
    sampleSize: 12,
  });
  assert.equal(defensive?.labelEn, "Defensive");

  assert.equal(deriveTeamSkill([6.5, 6.6], "Season regulars"), null);
  const skill = deriveTeamSkill([6.8, 7.0, 7.1, 7.2, 6.9, 7.3], "Ideal XI ratings");
  assert.ok(skill);
  assert.ok(skill!.rating >= 6.5 && skill!.rating <= 7.5);
  assert.equal(skill!.sourceEn, "Ideal XI ratings");

  console.log("team-hub.selftest: ok");
}

run();
