/**
 * Guards the /member/matches/[matchId] crash path that shipped with Seri Notlar:
 * passing a server-only translate function into the client SeriNotlarPanel.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { translateUiText } from "@/i18n/dictionaries";
import { buildSeriNotlarReport } from "./build";
import type { SeriMatchSample } from "./types";

function sample(partial: Partial<SeriMatchSample> & Pick<SeriMatchSample, "matchId" | "kickoffAt">): SeriMatchSample {
  return {
    venue: "home",
    opponentId: 2,
    opponentName: "Away FC",
    leagueName: "Süper Lig",
    competitionKind: "league",
    gf: 1,
    ga: 0,
    htGf: 0,
    htGa: 0,
    shots: 10,
    shotsOnTarget: 4,
    corners: 5,
    fouls: 12,
    yellowCards: 2,
    redCards: 0,
    possession: 55,
    xg: 1.1,
    xga: 0.6,
    oppShots: 8,
    oppShotsOnTarget: 3,
    oppCorners: 4,
    oppYellowCards: 1,
    oppRedCards: 0,
    oppFouls: 11,
    goalEvents: [],
    cardEvents: [],
    penaltiesScored: 0,
    penaltiesMissed: 0,
    penaltiesConceded: 0,
    ...partial,
  };
}

function assertJsonSerializable(value: unknown, label: string) {
  const raw = JSON.stringify(value);
  assert.ok(raw, `${label} must stringify`);
  assert.ok(!raw.includes("NaN"), `${label} must not contain NaN`);
  assert.ok(!raw.includes("Infinity"), `${label} must not contain Infinity`);
  JSON.parse(raw);
}

function run() {
  // 1) Report payload must be RSC/client-prop safe (plain JSON).
  const homeSamples = [
    sample({ matchId: 9430, kickoffAt: "2026-12-01T18:00:00.000Z", gf: 2, ga: 1 }),
    sample({ matchId: 9429, kickoffAt: "2026-11-24T18:00:00.000Z", venue: "away", gf: 0, ga: 0 }),
    sample({ matchId: 9428, kickoffAt: "2026-11-17T18:00:00.000Z", gf: 3, ga: 1 }),
  ];
  const report = buildSeriNotlarReport({
    matchId: 9430,
    homeTeamId: 1,
    awayTeamId: 2,
    homeTeam: "Home FC",
    awayTeam: "Away FC",
    homeSamples,
    awaySamples: homeSamples.map((s) => ({
      ...s,
      venue: s.venue === "home" ? "away" : "home",
      matchId: s.matchId + 50,
    })),
    h2hSamples: homeSamples.slice(0, 2),
    refereeName: null,
    refereeSamples: [],
  });
  assertJsonSerializable(report, "SeriNotlarReport");
  assert.equal(report.matchId, 9430);

  // 2) Client panel must not receive a server function prop (source guard).
  const pagePath = path.join(
    process.cwd(),
    "src",
    "app",
    "member",
    "matches",
    "[matchId]",
    "page.tsx",
  );
  const pageSource = readFileSync(pagePath, "utf8");
  const panelCall = pageSource.match(/<SeriNotlarPanel[\s\S]*?\/>/);
  assert.ok(panelCall, "SeriNotlarPanel must be rendered on match page");
  assert.equal(
    /(?:\s|^)t=\{/.test(panelCall[0]),
    false,
    "SeriNotlarPanel must not receive t={...} from the server page (RSC function props crash)",
  );
  assert.equal(
    /(?:\s|^)locale=\{/.test(panelCall[0]),
    false,
    "SeriNotlarPanel reads locale via useLanguage(); do not pass locale from the server page",
  );

  const panelPath = path.join(process.cwd(), "src", "components", "seri-notlar-panel.tsx");
  const panelSource = readFileSync(panelPath, "utf8");
  assert.match(panelSource, /useLanguage\(\)/);
  assert.match(panelSource, /"use client"/);

  // 3) Error UI dictionary keys used by app/error.tsx must resolve in both locales.
  for (const locale of ["tr", "en"] as const) {
    assert.equal(
      translateUiText("Something went wrong", locale),
      locale === "tr" ? "Bir şeyler ters gitti" : "Something went wrong",
    );
    assert.equal(
      translateUiText("Try again", locale),
      locale === "tr" ? "Tekrar dene" : "Try again",
    );
  }

  console.log("match-page-crash.selftest: ok");
}

run();
