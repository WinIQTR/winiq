/**
 * Offline A/B: soft prior must not change locked production path.
 * This only verifies renormalization / reliability gates.
 */
import assert from "node:assert/strict";

import {
  TEAM_STREAK_FACTS_VERSION,
  applyStreakSoftPrior,
  buildTeamStreakFeatureVector,
  samplesFromScores,
} from "@/lib/team-streak-facts-shared";

function run() {
  assert.equal(TEAM_STREAK_FACTS_VERSION, "team-streak-facts@v1");

  const home = samplesFromScores(
    Array.from({ length: 10 }, (_, i) => ({
      kickoffAt: `2026-01-${String(i + 1).padStart(2, "0")}T12:00:00.000Z`,
      gf: 2,
      ga: 0,
      venue: "home" as const,
      opponentId: 50 + i,
    })),
  );
  const away = samplesFromScores(
    Array.from({ length: 10 }, (_, i) => ({
      kickoffAt: `2026-01-${String(i + 1).padStart(2, "0")}T15:00:00.000Z`,
      gf: 0,
      ga: 1,
      venue: "away" as const,
      opponentId: 70 + i,
    })),
  );

  const features = buildTeamStreakFeatureVector({
    homeSamples: home,
    awaySamples: away,
  });
  assert.ok(features.reliability >= 0.9);
  assert.ok(features.homeWinStreak >= 5);

  const base = { home: 40, draw: 28, away: 32 };
  const next = applyStreakSoftPrior({ ...base, features, weightScale: 0.04 });
  assert.ok(next);
  assert.ok(next!.home > base.home);
  assert.ok(Math.abs(next!.home + next!.draw + next!.away - 100) < 0.05);

  console.log("team-streak-features-offline.selftest: ok");
}

run();
