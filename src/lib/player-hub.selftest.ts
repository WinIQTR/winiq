import assert from "node:assert/strict";

import {
  FORM_CHART_MIN_MATCHES,
  FORM_TREND_MIN_MATCHES,
  buildFormSeriesFromMatches,
  buildSeasonStatsRadar,
  lastFiveRecord,
  lastFiveSummaryKind,
  playerHubPath,
  shortPlayerName,
} from "@/lib/player-hub-shared";

function run() {
  assert.equal(playerHubPath(42), "/member/players/42");

  assert.deepEqual(buildSeasonStatsRadar(null), []);

  const thin = buildSeasonStatsRadar({
    minutes: 45,
    shots: 2,
    shotsOnTarget: 1,
    passAccuracy: 80,
    keyPasses: 1,
    successfulDribbles: 1,
    dribbleAttempts: 2,
    duels: 4,
    duelsWon: 2,
    tackles: 1,
    yellowCards: 0,
    redCards: 0,
    goals: 0,
    assists: 0,
  });
  assert.equal(thin.length, 0, "thin sample must not invent a radar");

  const rich = buildSeasonStatsRadar({
    minutes: 900,
    shots: 40,
    shotsOnTarget: 18,
    passAccuracy: 84,
    keyPasses: 22,
    successfulDribbles: 18,
    dribbleAttempts: 30,
    duels: 80,
    duelsWon: 48,
    tackles: 25,
    yellowCards: 3,
    redCards: 0,
    goals: 8,
    assists: 4,
  });
  assert.ok(rich.length >= 3, "rich season should yield a radar");
  for (const axis of rich) {
    assert.ok(axis.value >= 0 && axis.value <= 100, `${axis.key} out of range`);
    assert.ok(!/pace|shooting|skill|fifa/i.test(axis.labelEn), "no fake FIFA labels");
  }

  assert.equal(FORM_CHART_MIN_MATCHES, 1);
  assert.equal(FORM_TREND_MIN_MATCHES, 6);

  assert.equal(
    shortPlayerName({ name: "Victor Osimhen", firstName: "Victor", lastName: "Osimhen" }),
    "V. Osimhen",
  );
  assert.equal(
    shortPlayerName({ name: "Osimhen", firstName: null, lastName: null }),
    "Osimhen",
  );
  assert.equal(
    shortPlayerName({ name: "İlkay Gündoğan", firstName: "ilkay", lastName: "Gündoğan" }),
    "İ. Gündoğan",
  );

  assert.deepEqual(lastFiveRecord([]), { wins: 0, draws: 0, losses: 0, played: 0 });
  assert.deepEqual(
    lastFiveRecord([
      { homeAway: "HOME", homeScore: 2, awayScore: 0 },
      { homeAway: "AWAY", homeScore: 1, awayScore: 1 },
      { homeAway: "AWAY", homeScore: 3, awayScore: 0 },
      { homeAway: "HOME", homeScore: null, awayScore: null },
      { homeAway: "HOME", homeScore: 1, awayScore: 0 },
      { homeAway: "HOME", homeScore: 4, awayScore: 0 },
      { homeAway: "HOME", homeScore: 5, awayScore: 0 },
    ]),
    { wins: 3, draws: 1, losses: 1, played: 5 },
  );

  assert.equal(
    lastFiveSummaryKind({ wins: 0, draws: 0, losses: 0, played: 0 }, {
      seasonAppearances: 8,
      matchRowCount: 0,
    }),
    "missing_match_rows",
  );
  assert.equal(
    lastFiveSummaryKind({ wins: 0, draws: 0, losses: 0, played: 0 }, {
      seasonAppearances: 8,
      matchRowCount: 3,
    }),
    "no_scored_results",
  );
  assert.equal(
    lastFiveSummaryKind({ wins: 0, draws: 0, losses: 0, played: 0 }, {
      seasonAppearances: 0,
      matchRowCount: 0,
    }),
    "no_scored_results",
  );
  assert.equal(
    lastFiveSummaryKind({ wins: 2, draws: 1, losses: 2, played: 5 }, {
      seasonAppearances: 8,
      matchRowCount: 5,
    }),
    "record",
  );

  assert.deepEqual(
    buildFormSeriesFromMatches([
      { matchId: 3, rating: 7.1, kickoffAt: "2026-03-01T00:00:00.000Z" },
      { matchId: 2, rating: null, kickoffAt: "2026-02-20T00:00:00.000Z" },
      { matchId: 1, rating: 6.4, kickoffAt: "2026-02-10T00:00:00.000Z" },
    ]),
    [
      { matchId: 1, rating: 6.4, kickoffAt: "2026-02-10T00:00:00.000Z" },
      { matchId: 3, rating: 7.1, kickoffAt: "2026-03-01T00:00:00.000Z" },
    ],
  );
  assert.equal(buildFormSeriesFromMatches([]).length, 0);

  console.log("player-hub.selftest: ok");
}

run();
