import assert from "node:assert/strict";

import {
  applyStreakSoftPrior,
  buildTeamStreakFacts,
  buildTeamStreakFeatureVector,
  formatStreakFact,
  samplesFromScores,
  type TeamMatchSample,
} from "@/lib/team-streak-facts-shared";

function sample(
  partial: Partial<TeamMatchSample> & { gf: number; ga: number },
): TeamMatchSample {
  return samplesFromScores([
    {
      kickoffAt: partial.kickoffAt ?? "2026-01-01T12:00:00.000Z",
      gf: partial.gf,
      ga: partial.ga,
      venue: partial.venue ?? "home",
      opponentId: partial.opponentId ?? 99,
      htGf: partial.htGf,
      htGa: partial.htGa,
    },
  ])[0]!;
}

function run() {
  const home = [
    sample({ gf: 2, ga: 0, venue: "home", kickoffAt: "2026-01-01T12:00:00.000Z" }),
    sample({ gf: 1, ga: 0, venue: "home", kickoffAt: "2026-01-08T12:00:00.000Z" }),
    sample({ gf: 3, ga: 1, venue: "home", kickoffAt: "2026-01-15T12:00:00.000Z" }),
    sample({ gf: 2, ga: 1, venue: "home", kickoffAt: "2026-01-22T12:00:00.000Z" }),
    sample({ gf: 1, ga: 0, venue: "home", kickoffAt: "2026-01-29T12:00:00.000Z" }),
  ];
  const away = [
    sample({ gf: 1, ga: 1, venue: "away", kickoffAt: "2026-01-02T12:00:00.000Z" }),
    sample({ gf: 0, ga: 0, venue: "away", kickoffAt: "2026-01-09T12:00:00.000Z" }),
    sample({ gf: 2, ga: 2, venue: "away", kickoffAt: "2026-01-16T12:00:00.000Z" }),
    sample({ gf: 1, ga: 0, venue: "away", kickoffAt: "2026-01-23T12:00:00.000Z" }),
  ];

  const facts = buildTeamStreakFacts({
    homeTeam: "Galatasaray",
    awayTeam: "Rizespor",
    homeTeamId: 1,
    awayTeamId: 2,
    homeSamples: home,
    awaySamples: away,
    maxFacts: 3,
  });

  assert.equal(facts.insufficient, false);
  assert.ok(facts.facts.length >= 1);
  assert.ok(
    facts.facts.some(
      (f) =>
        formatStreakFact(f) ===
        "Galatasaray won their last 5 home matches.",
    ),
  );

  const empty = buildTeamStreakFacts({
    homeTeam: "A",
    awayTeam: "B",
    homeTeamId: 1,
    awayTeamId: 2,
    homeSamples: [],
    awaySamples: [sample({ gf: 1, ga: 0, venue: "away" })],
    maxFacts: 3,
  });
  assert.equal(empty.insufficient, true);

  const scoringHome = Array.from({ length: 6 }, (_, i) =>
    sample({
      gf: 1,
      ga: i % 2,
      venue: "home",
      kickoffAt: `2026-02-0${i + 1}T12:00:00.000Z`,
    }),
  );
  const scoringFacts = buildTeamStreakFacts({
    homeTeam: "Galatasaray",
    awayTeam: "X",
    homeTeamId: 1,
    awayTeamId: 9,
    homeSamples: scoringHome,
    awaySamples: away,
    maxFacts: 5,
  });
  assert.ok(
    scoringFacts.facts.some(
      (f) => formatStreakFact(f) === "Galatasaray have scored in their last 6 matches.",
    ),
  );

  const under = Array.from({ length: 5 }, (_, i) =>
    sample({
      gf: 1,
      ga: 0,
      venue: "home",
      kickoffAt: `2026-03-0${i + 1}T12:00:00.000Z`,
    }),
  );
  const underFacts = buildTeamStreakFacts({
    homeTeam: "Galatasaray",
    awayTeam: "Y",
    homeTeamId: 1,
    awayTeamId: 8,
    homeSamples: under,
    awaySamples: away,
    maxFacts: 5,
  });
  assert.ok(
    underFacts.facts.some((f) => /under 2\.5 goals/.test(formatStreakFact(f))),
  );

  const h2hHome = [
    sample({ gf: 2, ga: 1, venue: "home", opponentId: 2, kickoffAt: "2025-08-01T12:00:00.000Z" }),
    sample({ gf: 1, ga: 0, venue: "away", opponentId: 2, kickoffAt: "2025-11-01T12:00:00.000Z" }),
    sample({ gf: 3, ga: 0, venue: "home", opponentId: 2, kickoffAt: "2026-02-01T12:00:00.000Z" }),
    sample({ gf: 0, ga: 1, venue: "home", opponentId: 7, kickoffAt: "2026-02-08T12:00:00.000Z" }),
  ];
  const h2h = buildTeamStreakFacts({
    homeTeam: "Galatasaray",
    awayTeam: "Rizespor",
    homeTeamId: 1,
    awayTeamId: 2,
    homeSamples: h2hHome,
    awaySamples: away,
    maxFacts: 5,
  });
  assert.ok(
    h2h.facts.some(
      (f) =>
        f.kind === "h2h_wins" &&
        formatStreakFact(f) ===
          "Galatasaray won 3 of the last 3 meetings with Rizespor.",
    ),
  );

  const features = buildTeamStreakFeatureVector({
    homeSamples: home,
    awaySamples: away,
  });
  const adjusted = applyStreakSoftPrior({
    home: 45,
    draw: 25,
    away: 30,
    features: { ...features, reliability: 0.8 },
  });
  assert.ok(adjusted);
  assert.ok(Math.abs(adjusted!.home + adjusted!.draw + adjusted!.away - 100) < 0.05);
  assert.equal(
    applyStreakSoftPrior({
      home: 45,
      draw: 25,
      away: 30,
      features: { ...features, reliability: 0.1 },
    }),
    null,
  );

  // §4.1 v2 — failed to score / HT win / draw streak
  const blank = Array.from({ length: 4 }, (_, i) =>
    sample({
      gf: 0,
      ga: 1 + (i % 2),
      venue: "home",
      kickoffAt: `2026-04-0${i + 1}T12:00:00.000Z`,
      htGf: 0,
      htGa: 0,
    }),
  );
  const blankFacts = buildTeamStreakFacts({
    homeTeam: "Blank FC",
    awayTeam: "X",
    homeTeamId: 11,
    awayTeamId: 12,
    homeSamples: blank,
    awaySamples: away,
    maxFacts: 8,
  });
  assert.ok(
    blankFacts.facts.some(
      (f) =>
        f.kind === "failed_to_score_streak" &&
        formatStreakFact(f) === "Blank FC failed to score in their last 4 matches.",
    ),
  );

  const htLead = Array.from({ length: 4 }, (_, i) =>
    sample({
      gf: 2,
      ga: 0,
      venue: "home",
      kickoffAt: `2026-05-0${i + 1}T12:00:00.000Z`,
      htGf: 1,
      htGa: 0,
    }),
  );
  const htFacts = buildTeamStreakFacts({
    homeTeam: "Lead FC",
    awayTeam: "X",
    homeTeamId: 21,
    awayTeamId: 22,
    homeSamples: htLead,
    awaySamples: [],
    maxFacts: 10,
  });
  assert.ok(
    htFacts.facts.some(
      (f) =>
        f.kind === "ht_win_streak" &&
        formatStreakFact(f) === "Lead FC led at half-time in their last 4 matches.",
    ),
    `ht kinds: ${htFacts.facts.map((f) => f.kind).join(",")}`,
  );
  assert.ok(htFacts.facts.some((f) => f.kind === "win_to_nil_streak"));

  const draws = Array.from({ length: 3 }, (_, i) =>
    sample({
      gf: 1,
      ga: 1,
      venue: "away",
      kickoffAt: `2026-06-0${i + 1}T12:00:00.000Z`,
    }),
  );
  const drawFacts = buildTeamStreakFacts({
    homeTeam: "A",
    awayTeam: "Draw FC",
    homeTeamId: 1,
    awayTeamId: 31,
    homeSamples: [],
    awaySamples: draws,
    maxFacts: 6,
  });
  assert.ok(
    drawFacts.facts.some(
      (f) =>
        f.kind === "draw_streak" &&
        formatStreakFact(f) === "Draw FC drew their last 3 matches.",
    ),
    `draw kinds: ${drawFacts.facts.map((f) => f.kind).join(",")}`,
  );

  console.log("team-streak-facts-shared.selftest: ok");
}

run();
