import assert from "node:assert/strict";

import {
  europeCupCodeForApiId,
  europeCupLabel,
  pickNextDomesticAfterEurope,
} from "@/lib/europe-cup-context";

function run() {
  assert.equal(europeCupCodeForApiId(2), "UCL");
  assert.equal(europeCupCodeForApiId(3), "UEL");
  assert.equal(europeCupCodeForApiId(848), "UECL");
  assert.equal(europeCupCodeForApiId(39), null);

  assert.equal(europeCupLabel("UCL", "tr"), "ŞL");
  assert.equal(europeCupLabel("UEL", "tr"), "AL");
  assert.equal(europeCupLabel("UECL", "tr"), "KL");
  assert.equal(europeCupLabel("UCL", "en"), "UCL");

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

  console.log("europe-cup-context.selftest: ok");
}

run();
