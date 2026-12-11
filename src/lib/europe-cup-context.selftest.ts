import assert from "node:assert/strict";

import { classifyEuropeanRound } from "@/lib/european-competition-stage";
import {
  computeEuropeCupTableRanks,
  europeCupCodeForApiId,
  europeCupLabel,
  europeCupRankLabel,
  europeFollowBetTone,
  europeFollowBetToneLabel,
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
  ];

  const next = pickNextDomesticAfterEurope(10, europeKickoff, domestic);
  assert.ok(next);
  assert.equal(next.id, 2);

  const none = pickNextDomesticAfterEurope(99, europeKickoff, domestic);
  assert.equal(none, null);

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

  console.log("europe-cup-context.selftest: ok");
}

run();
