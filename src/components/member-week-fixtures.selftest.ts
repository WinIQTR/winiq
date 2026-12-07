/**
 * Guards /member/professional fixtures crash: RSC serializes kickoffAt as an
 * ISO string into client MemberWeekFixtures; Intl.format(string) throws
 * RangeError → app error boundary ("Bir şeyler ters gitti").
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { getMatchDayPart } from "@/lib/match-daypart";

function formatKickoffPartsLikeClient(value: Date | string, locale: "tr" | "en") {
  const date = value instanceof Date ? value : new Date(value);
  const lang = locale === "tr" ? "tr-TR" : "en-GB";
  const dayMonth = new Intl.DateTimeFormat(lang, {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
  }).format(date);
  const time = new Intl.DateTimeFormat(lang, {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const weekday = new Intl.DateTimeFormat(lang, {
    timeZone: "Europe/Istanbul",
    weekday: "short",
  }).format(date);
  return { dayMonth, time, weekday };
}

function run() {
  const iso = "2026-12-07T18:00:00.000Z";

  // Naive format (pre-fix) must throw — documents the live crash.
  assert.throws(
    () =>
      new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "numeric",
        month: "short",
      }).format(iso as unknown as Date),
    (error: unknown) =>
      error instanceof RangeError && String(error.message).includes("Invalid time value"),
    "raw ISO string must RangeError without asDate",
  );

  // Hydrated path used by MemberWeekFixtures must succeed for both shapes.
  const fromIso = formatKickoffPartsLikeClient(iso, "tr");
  const fromDate = formatKickoffPartsLikeClient(new Date(iso), "tr");
  assert.equal(fromIso.dayMonth, fromDate.dayMonth);
  assert.equal(fromIso.time, fromDate.time);
  assert.equal(fromIso.weekday, fromDate.weekday);
  assert.ok(fromIso.dayMonth.length > 0);
  assert.ok(fromIso.time.length > 0);

  assert.equal(getMatchDayPart(iso), getMatchDayPart(new Date(iso)));
  assert.ok(getMatchDayPart(iso) === "day" || getMatchDayPart(iso) === "night");

  // Source guard: client list must hydrate Dates (same class as Special List).
  const source = readFileSync(
    path.join(process.cwd(), "src/components/member-week-fixtures.tsx"),
    "utf8",
  );
  assert.match(source, /function asDate\(/);
  assert.match(source, /asDate\(row\.kickoffAt\)/);
  assert.match(source, /kickoffAt: Date \| string/);

  console.log("member-week-fixtures.selftest: ok");
}

run();
