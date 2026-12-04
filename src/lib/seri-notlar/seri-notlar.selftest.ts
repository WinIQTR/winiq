import assert from "node:assert/strict";

import { buildSeriNotlarReport } from "./build";
import {
  calcGenelForm,
  calcGolDakikalari,
  calcH2H,
  calcIlkYari,
  calcKart,
  calcKorner,
  calcSaha,
  calcSkorDagilimi,
} from "./calc";
import { formatNote, goalMinute, windowSamples } from "./helpers";
import type { SeriMatchSample } from "./types";

function sample(
  partial: Partial<SeriMatchSample> & {
    gf: number;
    ga: number;
    matchId: number;
    kickoffAt: string;
  },
): SeriMatchSample {
  return {
    venue: "home",
    opponentId: 99,
    opponentName: "Rival",
    leagueName: "Süper Lig",
    competitionKind: "league",
    htGf: null,
    htGa: null,
    shots: null,
    shotsOnTarget: null,
    corners: null,
    fouls: null,
    yellowCards: null,
    redCards: null,
    possession: null,
    xg: null,
    xga: null,
    oppShots: null,
    oppShotsOnTarget: null,
    oppCorners: null,
    oppYellowCards: null,
    oppRedCards: null,
    oppFouls: null,
    goalEvents: [],
    cardEvents: [],
    penaltiesScored: 0,
    penaltiesMissed: 0,
    penaltiesConceded: 0,
    ...partial,
  };
}

function run() {
  assert.equal(goalMinute(10), "1-15");
  assert.equal(goalMinute(45), "31-45+");
  assert.equal(goalMinute(90), "76-90+");

  const homeSamples: SeriMatchSample[] = [
    sample({
      matchId: 1,
      kickoffAt: "2026-01-01T12:00:00.000Z",
      gf: 2,
      ga: 0,
      htGf: 1,
      htGa: 0,
      venue: "home",
      corners: 6,
      oppCorners: 3,
      shots: 12,
      shotsOnTarget: 5,
      yellowCards: 2,
      oppYellowCards: 1,
      goalEvents: [
        { elapsed: 12, extra: null, teamId: 1, detail: "Normal Goal", playerName: "A" },
        { elapsed: 70, extra: null, teamId: 1, detail: "Normal Goal", playerName: "B" },
      ],
    }),
    sample({
      matchId: 2,
      kickoffAt: "2026-01-08T12:00:00.000Z",
      gf: 1,
      ga: 1,
      htGf: 0,
      htGa: 0,
      venue: "away",
      corners: 4,
      oppCorners: 5,
      shots: 8,
      shotsOnTarget: 3,
      yellowCards: 1,
      oppYellowCards: 2,
      goalEvents: [
        { elapsed: 55, extra: null, teamId: 99, detail: "Normal Goal", playerName: "X" },
        { elapsed: 80, extra: null, teamId: 1, detail: "Penalty", playerName: "A" },
      ],
      penaltiesScored: 1,
    }),
    sample({
      matchId: 3,
      kickoffAt: "2026-01-15T12:00:00.000Z",
      gf: 3,
      ga: 1,
      htGf: 2,
      htGa: 0,
      venue: "home",
      corners: 7,
      oppCorners: 2,
      shots: 14,
      shotsOnTarget: 7,
      yellowCards: 0,
      oppYellowCards: 3,
      goalEvents: [
        { elapsed: 5, extra: null, teamId: 1, detail: "Normal Goal", playerName: "A" },
        { elapsed: 40, extra: null, teamId: 1, detail: "Normal Goal", playerName: "C" },
        { elapsed: 66, extra: null, teamId: 99, detail: "Normal Goal", playerName: "Y" },
        { elapsed: 88, extra: null, teamId: 1, detail: "Normal Goal", playerName: "A" },
      ],
    }),
    sample({
      matchId: 4,
      kickoffAt: "2026-01-22T12:00:00.000Z",
      gf: 0,
      ga: 2,
      htGf: 0,
      htGa: 1,
      venue: "away",
      corners: 2,
      oppCorners: 8,
      shots: 5,
      shotsOnTarget: 1,
      yellowCards: 3,
      oppYellowCards: 1,
      goalEvents: [
        { elapsed: 20, extra: null, teamId: 99, detail: "Normal Goal", playerName: "Z" },
        { elapsed: 75, extra: null, teamId: 99, detail: "Normal Goal", playerName: "Z" },
      ],
    }),
    sample({
      matchId: 5,
      kickoffAt: "2026-01-29T12:00:00.000Z",
      gf: 2,
      ga: 1,
      htGf: 0,
      htGa: 1,
      venue: "home",
      corners: 5,
      oppCorners: 4,
      shots: 11,
      shotsOnTarget: 4,
      yellowCards: 1,
      oppYellowCards: 1,
      goalEvents: [
        { elapsed: 33, extra: null, teamId: 99, detail: "Normal Goal", playerName: "Q" },
        { elapsed: 61, extra: null, teamId: 1, detail: "Normal Goal", playerName: "A" },
        { elapsed: 85, extra: null, teamId: 1, detail: "Normal Goal", playerName: "B" },
      ],
    }),
  ];

  // Cup sample should be filtered out on league scope
  const withCup = [
    ...homeSamples,
    sample({
      matchId: 99,
      kickoffAt: "2026-02-01T12:00:00.000Z",
      gf: 5,
      ga: 0,
      competitionKind: "cup",
      venue: "home",
    }),
  ];
  const leagueOnly = windowSamples(withCup, 10, "overall", "league");
  assert.equal(leagueOnly.length, 5);
  assert.ok(leagueOnly.every((s) => s.competitionKind === "league"));

  const ctx = {
    teamId: 1,
    teamName: "Galatasaray",
    samples: homeSamples,
    players: [],
    injuries: [],
    scope: "league" as const,
    updatedAt: "2026-01-29T12:00:00.000Z",
  };

  const genel = calcGenelForm(ctx, 5);
  assert.equal(genel.available, true);
  assert.equal(genel.meta.sampleSize, 5);
  assert.ok(genel.stats.some((s) => s.key === "form" && s.available));
  assert.ok(genel.notes.length >= 2);
  assert.ok(formatNote(genel.notes[0]!).includes("Galatasaray"));
  assert.ok(genel.notes.some((note) => note.sourceEn.includes("BTTS")));

  const saha = calcSaha(ctx, 5);
  assert.equal(saha.available, true);
  assert.ok(saha.stats.some((s) => s.key === "home_form" && s.available));
  assert.ok(saha.stats.some((s) => s.key === "away_form" && s.available));

  const iy = calcIlkYari(ctx, 5);
  assert.equal(iy.available, true);
  assert.ok(iy.stats.some((s) => s.key === "ht_form"));

  const minutes = calcGolDakikalari(ctx, 5);
  assert.equal(minutes.available, true);
  assert.ok(minutes.stats.some((s) => s.key.startsWith("for_")));

  const emptyMinutes = calcGolDakikalari(
    {
      ...ctx,
      samples: homeSamples.map((s) => ({ ...s, goalEvents: [] })),
    },
    5,
  );
  assert.equal(emptyMinutes.available, false);
  assert.equal(emptyMinutes.emptyReasonEn, "Data not available");

  const scores = calcSkorDagilimi(ctx, 5);
  assert.ok(scores.stats.some((s) => s.key === "o25" && s.available));
  assert.ok(scores.stats.some((s) => s.key === "btts" && s.available));
  assert.ok(scores.stats.some((s) => s.key === "top_scores" && s.available));
  assert.ok(scores.notes[0]?.sourceEn.includes("Over 2.5"));

  const korner = calcKorner(ctx, 5);
  assert.equal(korner.available, true);
  assert.ok(korner.stats.some((s) => s.key === "corners_for"));

  const kart = calcKart(
    {
      ...ctx,
      samples: homeSamples.map((s, index) => ({
        ...s,
        fouls: 10 + index,
        cardEvents: [
          {
            elapsed: index % 2 === 0 ? 22 : 67,
            extra: null,
            teamId: 1,
            detail: "Yellow Card",
          },
        ],
      })),
    },
    5,
  );
  assert.equal(kart.available, true);
  assert.ok(kart.stats.some((s) => s.key === "yellow_avg" && s.available));
  assert.ok(kart.stats.some((s) => s.key === "cards_o2.5"));
  assert.ok(kart.stats.some((s) => s.key === "ht_cards_rate" && s.available));
  assert.ok(kart.stats.some((s) => s.key === "h2_cards_rate" && s.available));
  assert.ok(kart.notes[0]?.sourceEn.includes("yellow cards"));

  // Low sample label
  const thin = calcGenelForm(
    {
      ...ctx,
      samples: homeSamples.slice(0, 3),
    },
    5,
  );
  assert.equal(thin.meta.lowSample, true);
  assert.ok(thin.stats.every((s) => s.lowSample || s.sampleSize < 5));

  // Venue windows
  const homeOnly = windowSamples(homeSamples, 5, "home", "league");
  assert.ok(homeOnly.every((s) => s.venue === "home"));
  assert.equal(homeOnly.length, 3);

  // Percentage from real counts
  const o25 = scores.stats.find((s) => s.key === "o25")!;
  assert.ok(o25.rate != null);
  assert.ok(o25.rate! >= 0 && o25.rate! <= 1);

  const h2h = calcH2H("Galatasaray", "Fenerbahçe", homeSamples, ctx.updatedAt);
  assert.equal(h2h.available, true);
  assert.ok(h2h.notes[0]?.sourceEn.includes("Past H2H"));

  const report = buildSeriNotlarReport({
    matchId: 100,
    homeTeamId: 1,
    awayTeamId: 2,
    homeTeam: "Galatasaray",
    awayTeam: "Rizespor",
    homeSamples,
    awaySamples: homeSamples.map((s) => ({
      ...s,
      venue: s.venue === "home" ? "away" : "home",
      matchId: s.matchId + 100,
    })),
    h2hSamples: homeSamples.slice(0, 2),
    refereeName: null,
    refereeSamples: [],
  });
  assert.equal(report.home.categories.length, 11);
  assert.equal(report.shared.h2h.id, "h2h");
  assert.equal(report.shared.hakem.available, false);
  assert.ok(report.provider);
  assert.ok(report.updatedAt);
  // Crash path: client panel receives report as RSC props — must be JSON-safe.
  const serialized = JSON.stringify(report);
  assert.ok(serialized);
  assert.ok(!serialized.includes("NaN"));
  assert.ok(!serialized.includes("Infinity"));
  assert.deepEqual(JSON.parse(serialized), JSON.parse(serialized));

  // Half missing → empty state
  const noHt = calcIlkYari(
    {
      ...ctx,
      samples: homeSamples.map((s) => ({ ...s, htGf: null, htGa: null })),
    },
    5,
  );
  assert.equal(noHt.available, false);

  console.log("seri-notlar.selftest: ok");
}

run();
