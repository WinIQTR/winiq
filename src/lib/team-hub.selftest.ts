import assert from "node:assert/strict";

/**
 * Pure checks for team-hub market column derivation (mirrors loadTeamHub rules).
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

function run() {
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

  console.log("team-hub.selftest: ok");
}

run();
