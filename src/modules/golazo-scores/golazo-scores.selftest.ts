import assert from "node:assert/strict";

import {
  buildScoresBoard,
  displayScore,
  groupScoresByLeague,
  statusChip,
} from "./build-board";
import {
  addIstanbulDays,
  istanbulDayKey,
  resolveScoresWindow,
} from "./istanbul-window";
import type { ScoresMatchRow } from "./types";

const fixed = new Date("2026-12-04T12:00:00+03:00");

{
  assert.equal(istanbulDayKey(fixed), "2026-12-04");
  const today = resolveScoresWindow("today", fixed);
  assert.equal(today.fromDayKey, "2026-12-04");
  assert.equal(today.toDayKeyExclusive, "2026-12-05");
  assert.equal(today.dayLabelTr, "Bugün");

  const days3 = resolveScoresWindow("days3", fixed);
  assert.equal(days3.fromDayKey, "2026-12-02");
  assert.equal(days3.toDayKeyExclusive, "2026-12-05");

  const days5 = resolveScoresWindow("days5", fixed);
  assert.equal(days5.fromDayKey, addIstanbulDays("2026-12-04", -4));
  assert.equal(days5.fromDayKey, "2026-11-30");

  const tomorrow = resolveScoresWindow("tomorrow", fixed);
  assert.equal(tomorrow.fromDayKey, "2026-12-05");
}

const sample: ScoresMatchRow[] = [
  {
    matchId: 1,
    kickoffAt: "2026-12-04T15:00:00.000Z",
    status: "LIVE",
    statusShort: "45",
    homeTeam: "Home A",
    awayTeam: "Away A",
    homeTeamLogo: null,
    awayTeamLogo: null,
    homeScore: 1,
    awayScore: 0,
    leagueName: "Süper Lig",
    leagueApiId: 203,
    round: "R15",
  },
  {
    matchId: 2,
    kickoffAt: "2026-12-04T18:00:00.000Z",
    status: "SCHEDULED",
    statusShort: "NS",
    homeTeam: "Home B",
    awayTeam: "Away B",
    homeTeamLogo: null,
    awayTeamLogo: null,
    homeScore: null,
    awayScore: null,
    leagueName: "Premier League",
    leagueApiId: 39,
    round: null,
  },
  {
    matchId: 3,
    kickoffAt: "2026-12-04T12:00:00.000Z",
    status: "FINISHED",
    statusShort: "FT",
    homeTeam: "Home C",
    awayTeam: "Away C",
    homeTeamLogo: null,
    awayTeamLogo: null,
    homeScore: 2,
    awayScore: 2,
    leagueName: "Süper Lig",
    leagueApiId: 203,
    round: "R15",
  },
];

{
  assert.equal(displayScore(sample[1]!), "–");
  assert.equal(displayScore(sample[0]!), "1–0");
  assert.equal(statusChip(sample[0]!, "tr"), "45");
  assert.equal(statusChip(sample[2]!, "en"), "FT");

  const leagues = groupScoresByLeague(sample);
  assert.equal(leagues.length, 2);
  const superLig = leagues.find((g) => g.leagueApiId === 203)!;
  assert.equal(superLig.matches.length, 2);

  const liveBoard = buildScoresBoard({
    rows: sample,
    range: "today",
    slate: "live",
    now: fixed,
  });
  assert.equal(liveBoard.empty, false);
  assert.equal(liveBoard.totals.live, 1);
  assert.equal(liveBoard.leagues.length, 1);
  assert.equal(liveBoard.leagues[0]!.matches[0]!.matchId, 1);

  const emptyLive = buildScoresBoard({
    rows: sample.filter((r) => r.status !== "LIVE"),
    range: "today",
    slate: "live",
    now: fixed,
  });
  assert.equal(emptyLive.empty, true);
  assert.match(emptyLive.emptyReasonTr, /canlı maç yok/i);
}

console.log("golazo-scores selftest OK", {
  today: resolveScoresWindow("today", fixed).fromDayKey,
  leagues: groupScoresByLeague(sample).length,
});
