/**
 * Self-test: member honesty / calibration panel.
 * Run: npx tsx src/modules/member-track-record/honesty.selftest.ts
 */

import assert from "node:assert/strict";

import {
  buildMemberHonestyReport,
  normalizePickProbability,
} from "@/modules/member-track-record";

assert.equal(normalizePickProbability(65), 0.65);
assert.equal(normalizePickProbability(0.72), 0.72);
assert.equal(normalizePickProbability(null), null);
assert.equal(normalizePickProbability(150), null);

const report = buildMemberHonestyReport([
  { probability: 0.7, won: true },
  { probability: 0.7, won: true },
  { probability: 0.7, won: false },
  { probability: 0.4, won: false },
  { probability: 0.55, won: true },
  { probability: 0.55, won: false },
]);

assert.equal(report.settled, 6);
assert.equal(report.hits, 3);
assert.equal(report.misses, 3);
assert.ok(report.hitRate !== null && Math.abs(report.hitRate - 0.5) < 1e-12);
assert.ok(report.brier !== null && report.brier > 0);
assert.ok(report.favouriteSamples >= 4);
assert.ok(report.calibration.some((bin) => bin.samples > 0));
assert.ok(report.ece !== null);

const empty = buildMemberHonestyReport([]);
assert.equal(empty.settled, 0);
assert.equal(empty.hitRate, null);
assert.equal(empty.brier, null);

console.log("member-track-record honesty.selftest: ok");
