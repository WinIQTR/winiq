import { isMidweekKickoff } from "./schedule-flags";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

// 2026-12-01 is a Tuesday UTC
assert(isMidweekKickoff(new Date("2026-12-01T19:00:00.000Z")), "Tue midweek");
assert(isMidweekKickoff(new Date("2026-12-02T19:00:00.000Z")), "Wed midweek");
assert(isMidweekKickoff(new Date("2026-12-03T19:00:00.000Z")), "Thu midweek");
assert(!isMidweekKickoff(new Date("2026-12-05T15:00:00.000Z")), "Sat not midweek");
assert(!isMidweekKickoff(new Date("2026-12-06T15:00:00.000Z")), "Sun not midweek");

console.log("standing-context.selftest: ok");
