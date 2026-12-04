import assert from "node:assert/strict";

import type { BetMarketGroup } from "@/lib/bet-market-catalog";

import {
  buildOuFeatureChecklist,
  leanFromExpectedTotal,
} from "./build-checklist";
import {
  lineMarketsFromCatalog,
  parseOuSelection,
  valueOuShortlistHint,
} from "./from-match-facts";
import { OU_CHECKLIST_LINES } from "./types";

{
  assert.equal(leanFromExpectedTotal(3.1, 2.5), "over");
  assert.equal(leanFromExpectedTotal(1.8, 2.5), "under");
}

{
  const report = buildOuFeatureChecklist({
    homeTeam: "Home FC",
    awayTeam: "Away United",
    expectedHomeGoals: 1.7,
    expectedAwayGoals: 1.4,
    lineMarkets: [
      { line: 1.5, overProb: 0.78, underProb: 0.22 },
      { line: 2.5, overProb: 0.62, underProb: 0.38 },
      { line: 3.5, overProb: 0.34, underProb: 0.66 },
    ],
    homeOver25Rate: 60,
    awayOver25Rate: 55,
    homeGoalsScoredPerGame: 1.8,
    awayGoalsScoredPerGame: 1.3,
    homeGoalsConcededPerGame: 1.1,
    awayGoalsConcededPerGame: 1.5,
  });

  assert.equal(report.expectedTotal, 3.1);
  assert.equal(report.lines.length, 3);
  const o15 = report.lines.find((row) => row.line === 1.5)!;
  const o25 = report.lines.find((row) => row.line === 2.5)!;
  const u35 = report.lines.find((row) => row.line === 3.5)!;
  assert.equal(o15.side, "over");
  assert.equal(o15.shortlistEligible, true);
  assert.ok(o25.passCount >= 2);
  assert.equal(u35.side, "under");
  assert.ok(report.shortlist.length >= 1);
  assert.ok(report.shortlist.every((row) => row.shortlistEligible));
}

{
  const empty = buildOuFeatureChecklist({
    homeTeam: "A",
    awayTeam: "B",
    expectedHomeGoals: null,
    expectedAwayGoals: null,
    lineMarkets: [],
  });
  assert.equal(empty.expectedTotal, null);
  assert.ok(empty.lines.every((row) => !row.shortlistEligible));
  assert.ok(
    empty.lines.every((row) =>
      row.checklist.some((item) => item.status === "unknown"),
    ),
  );
}

{
  const groups: BetMarketGroup[] = [
    {
      number: 5,
      title: "Toplam Gol Alt / Üst",
      available: true,
      reason: null,
      options: [
        {
          key: "tg-1.5-alt",
          selection: "1.5 ALT ★",
          probability: 22,
          fairOdds: 4.5,
          score: 0,
          tier: "MEDIUM",
          estimated: false,
        },
        {
          key: "tg-1.5-ust",
          selection: "1.5 ÜST ★",
          probability: 78,
          fairOdds: 1.28,
          score: 0,
          tier: "STRONG",
          estimated: false,
        },
        {
          key: "tg-2.5-alt",
          selection: "2.5 ALT ★",
          probability: 40,
          fairOdds: 2.5,
          score: 0,
          tier: "MEDIUM",
          estimated: false,
        },
        {
          key: "tg-2.5-ust",
          selection: "2.5 ÜST ★",
          probability: 60,
          fairOdds: 1.67,
          score: 0,
          tier: "STRONG",
          estimated: false,
        },
        {
          key: "tg-3.5-alt",
          selection: "3.5 ALT ★",
          probability: 65,
          fairOdds: 1.54,
          score: 0,
          tier: "STRONG",
          estimated: false,
        },
        {
          key: "tg-3.5-ust",
          selection: "3.5 ÜST ★",
          probability: 35,
          fairOdds: 2.86,
          score: 0,
          tier: "WEAK",
          estimated: false,
        },
      ],
    },
  ];
  const lines = lineMarketsFromCatalog(groups);
  assert.equal(lines.length, 3);
  assert.ok(
    Math.abs((lines.find((r) => r.line === 2.5)?.overProb ?? 0) - 0.6) < 1e-9,
  );
}

{
  assert.equal(parseOuSelection("2.5 ÜST ★")?.side, "over");
  assert.equal(parseOuSelection("Under 1.5")?.line, 1.5);
  assert.equal(parseOuSelection("MS 1"), null);
  const hint = valueOuShortlistHint({
    market: "Total Goals Over / Under",
    selection: "2.5 ÜST ★",
    modelProbability: 62,
  });
  assert.equal(hint?.eligible, true);
  const watch = valueOuShortlistHint({
    market: "Toplam Gol Alt / Üst",
    selection: "3.5 ALT",
    modelProbability: 51,
  });
  assert.equal(watch?.eligible, false);
  assert.equal(
    valueOuShortlistHint({
      market: "Match Result",
      selection: "Home",
      modelProbability: 70,
    }),
    null,
  );
}

console.log("ou-checklist selftest OK", {
  lines: OU_CHECKLIST_LINES.length,
});
