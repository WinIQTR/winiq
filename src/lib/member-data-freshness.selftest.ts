import assert from "node:assert/strict";

import {
  pickLatestIso,
  resolveMemberDataFreshness,
} from "@/lib/member-data-freshness-shared";

assert.equal(pickLatestIso(), null);
assert.equal(pickLatestIso(null, undefined, "not-a-date"), null);
assert.equal(
  pickLatestIso("2026-12-10T10:00:00.000Z", "2026-12-11T08:00:00.000Z"),
  "2026-12-11T08:00:00.000Z",
);
assert.equal(
  pickLatestIso(new Date("2026-12-09T12:00:00.000Z"), "2026-12-08T12:00:00.000Z"),
  "2026-12-09T12:00:00.000Z",
);

assert.deepEqual(
  resolveMemberDataFreshness({}),
  { updatedAtIso: null, source: "none" },
);

assert.deepEqual(
  resolveMemberDataFreshness({
    snapshotGeneratedAt: "2026-12-09T08:42:00.000Z",
  }),
  {
    updatedAtIso: "2026-12-09T08:42:00.000Z",
    source: "snapshot_file",
  },
);

// Neon ImportRun wins over older snapshot file (no redeploy needed).
assert.deepEqual(
  resolveMemberDataFreshness({
    importRunFinishedAt: "2026-12-11T03:30:00.000Z",
    snapshotGeneratedAt: "2026-12-09T08:42:00.000Z",
  }),
  {
    updatedAtIso: "2026-12-11T03:30:00.000Z",
    source: "neon_import_run",
  },
);

// Newer SmartPick activity beats an older ImportRun stamp.
assert.deepEqual(
  resolveMemberDataFreshness({
    importRunFinishedAt: "2026-12-10T03:30:00.000Z",
    smartPickUpdatedAt: "2026-12-11T12:00:00.000Z",
    snapshotGeneratedAt: "2026-12-09T08:42:00.000Z",
  }),
  {
    updatedAtIso: "2026-12-11T12:00:00.000Z",
    source: "neon_smart_pick",
  },
);

// Invalid snapshot alone → honest none (never wall-clock).
assert.deepEqual(
  resolveMemberDataFreshness({
    snapshotGeneratedAt: "bogus",
  }),
  { updatedAtIso: null, source: "none" },
);

console.log("member-data-freshness.selftest: ok");
