import assert from "node:assert/strict";

import { formatLeagueDisplayLabel } from "@/lib/league-display-label";

assert.equal(formatLeagueDisplayLabel("Premier League"), "EPL");
assert.equal(formatLeagueDisplayLabel("La Liga"), "La Liga");
assert.equal(formatLeagueDisplayLabel("UEFA Champions League"), "UCL");
assert.equal(formatLeagueDisplayLabel("Süper Lig"), "Süper Lig");
assert.equal(formatLeagueDisplayLabel(""), "—");
assert.equal(formatLeagueDisplayLabel("Some Niche Cup"), "Some Niche Cup");
assert.equal(
  formatLeagueDisplayLabel("Premier League", { preferCode: true }),
  "EPL",
);

console.log("league-display-label.selftest: ok");
