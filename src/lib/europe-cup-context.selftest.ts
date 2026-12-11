import assert from "node:assert/strict";

import { classifyEuropeanRound } from "@/lib/european-competition-stage";
import {
  computeEuropeCupTableRanks,
  consecutiveConcededSeriesLabel,
  europeCupCodeForApiId,
  europeCupLabel,
  europeCupRankLabel,
  europeFollowBetTone,
  europeFollowBetToneLabel,
  europeImpactCommentary,
  europeImpactToneLabel,
  filterDomesticByVenue,
  goalsForTeam,
  pickDomesticWindowAfterEurope,
  pickNextDomesticAfterEurope,
  postEuropeResultLabel,
} from "@/lib/europe-cup-shared";

function run() {
  assert.equal(europeCupCodeForApiId(2), "UCL");
  assert.equal(europeCupCodeForApiId(3), "UEL");
  assert.equal(europeCupCodeForApiId(848), "UECL");
  assert.equal(europeCupCodeForApiId(39), null);

  assert.equal(europeCupLabel("UCL", "tr"), "ŞL");
  assert.equal(europeCupLabel("UEL", "tr"), "AL");
  assert.equal(europeCupLabel("UECL", "tr"), "KL");
  assert.equal(europeCupLabel("UCL", "en"), "UCL");
  assert.equal(europeCupRankLabel("UCL", 5, "tr"), "ŞL #5");
  assert.equal(europeCupRankLabel("UEL", null, "tr"), "AL");

  const europeKickoff = new Date("2026-09-17T19:00:00.000Z");
  const nextEuropeKickoff = new Date("2026-10-01T19:00:00.000Z");
  const domestic = [
    {
      id: 1,
      kickoffAt: new Date("2026-09-14T16:00:00.000Z"),
      status: "FINISHED",
      homeScore: 2,
      awayScore: 0,
      homeTeamId: 10,
      awayTeamId: 20,
    },
    {
      id: 2,
      kickoffAt: new Date("2026-09-20T16:00:00.000Z"),
      status: "FINISHED",
      homeScore: 1,
      awayScore: 1,
      homeTeamId: 10,
      awayTeamId: 30,
    },
    {
      id: 3,
      kickoffAt: new Date("2026-09-27T16:00:00.000Z"),
      status: "FINISHED",
      homeScore: 0,
      awayScore: 2,
      homeTeamId: 40,
      awayTeamId: 10,
    },
    {
      id: 4,
      kickoffAt: new Date("2026-10-05T16:00:00.000Z"),
      status: "FINISHED",
      homeScore: 3,
      awayScore: 0,
      homeTeamId: 10,
      awayTeamId: 50,
    },
  ];

  const next = pickNextDomesticAfterEurope(10, europeKickoff, domestic);
  assert.ok(next);
  assert.equal(next.id, 2);

  const none = pickNextDomesticAfterEurope(99, europeKickoff, domestic);
  assert.equal(none, null);

  const window = pickDomesticWindowAfterEurope(
    10,
    europeKickoff,
    nextEuropeKickoff,
    domestic,
  );
  assert.deepEqual(
    window.map((match) => match.id),
    [2, 3],
  );

  const afterLastEurope = pickDomesticWindowAfterEurope(
    10,
    nextEuropeKickoff,
    null,
    domestic,
  );
  assert.deepEqual(
    afterLastEurope.map((match) => match.id),
    [4],
  );

  assert.deepEqual(goalsForTeam(10, 10, 2, 1), { scored: 2, conceded: 1 });
  assert.deepEqual(goalsForTeam(10, 40, 0, 2), { scored: 2, conceded: 0 });

  const ranks = computeEuropeCupTableRanks(
    [
      {
        status: "FINISHED",
        round: "League Stage - 1",
        homeScore: 3,
        awayScore: 0,
        homeTeamId: 100,
        awayTeamId: 200,
        leagueApiId: 2,
      },
      {
        status: "FINISHED",
        round: "League Stage - 2",
        homeScore: 1,
        awayScore: 1,
        homeTeamId: 100,
        awayTeamId: 300,
        leagueApiId: 2,
      },
      {
        status: "FINISHED",
        round: "League Stage - 1",
        homeScore: 2,
        awayScore: 1,
        homeTeamId: 300,
        awayTeamId: 200,
        leagueApiId: 2,
      },
      {
        status: "FINISHED",
        round: "Qualifying Round",
        homeScore: 5,
        awayScore: 0,
        homeTeamId: 200,
        awayTeamId: 400,
        leagueApiId: 2,
      },
    ],
    classifyEuropeanRound,
  );
  assert.equal(ranks.get(100)?.UCL, 1);
  assert.equal(ranks.get(300)?.UCL, 2);
  assert.equal(ranks.get(200)?.UCL, 3);
  assert.equal(ranks.get(400)?.UCL, undefined);

  assert.equal(europeFollowBetTone(2), "dikkat");
  assert.equal(europeFollowBetTone(3), "dikkat");
  assert.equal(europeFollowBetTone(4), "notr");
  assert.equal(europeFollowBetTone(-1), "notr");
  assert.equal(europeFollowBetToneLabel("dikkat", "tr"), "Dikkat");
  assert.equal(europeFollowBetToneLabel("notr", "tr"), "Nötr");
  assert.equal(postEuropeResultLabel("W", "tr"), "G");
  assert.equal(postEuropeResultLabel("D", "tr"), "B");
  assert.equal(postEuropeResultLabel("L", "tr"), "M");

  const lossShort = europeImpactCommentary({
    restDays: 2,
    result: "L",
    conceded: true,
    consecutiveConceded: 1,
    isFirstAfterEurope: true,
  });
  assert.equal(lossShort.tone, "etkiliyor");
  assert.match(lossShort.commentaryTr, /etkilediği/);

  const streak = europeImpactCommentary({
    restDays: 5,
    result: "D",
    conceded: true,
    consecutiveConceded: 3,
    isFirstAfterEurope: false,
  });
  assert.equal(streak.tone, "etkiliyor");
  assert.match(streak.commentaryTr, /peş peşe gol yeme/);

  const solid = europeImpactCommentary({
    restDays: 2,
    result: "W",
    conceded: false,
    consecutiveConceded: 0,
    isFirstAfterEurope: true,
  });
  assert.equal(solid.tone, "etkilemiyor");
  assert.match(solid.commentaryTr, /etkilemiyor/);

  const unclear = europeImpactCommentary({
    restDays: 6,
    result: "D",
    conceded: true,
    consecutiveConceded: 1,
    isFirstAfterEurope: false,
  });
  assert.equal(unclear.tone, "belirsiz");

  assert.equal(europeImpactToneLabel("etkiliyor", "tr"), "Etkiliyor");
  assert.equal(europeImpactToneLabel("etkilemiyor", "tr"), "Etkilemiyor");
  assert.equal(europeImpactToneLabel("belirsiz", "tr"), "Belirsiz");
  assert.equal(consecutiveConcededSeriesLabel(1, "tr"), "—");
  assert.equal(consecutiveConcededSeriesLabel(3, "tr"), "Gol yeme ×3");

  const venueRows = [
    { id: 1, isHome: true },
    { id: 2, isHome: false },
    { id: 3, isHome: true },
  ];
  assert.deepEqual(
    filterDomesticByVenue(venueRows, "ALL").map((row) => row.id),
    [1, 2, 3],
  );
  assert.deepEqual(
    filterDomesticByVenue(venueRows, "HOME").map((row) => row.id),
    [1, 3],
  );
  assert.deepEqual(
    filterDomesticByVenue(venueRows, "AWAY").map((row) => row.id),
    [2],
  );

  console.log("europe-cup-context.selftest: ok");
}

run();
