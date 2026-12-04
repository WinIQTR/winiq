import assert from "node:assert/strict";

import { loadBundledStatsBombSample, parseStatsBombSample } from "./load-sample";
import {
  memberVaepInsightForMatch,
  runOfflineVaepXtPipeline,
} from "./pipeline";
import { statsBombEventsToSpadl } from "./statsbomb-to-spadl";
import { toSpadlCoords } from "./spadl";
import { foundationXtAt } from "./xt-foundation";
import { SPADL_FIELD_LENGTH, SPADL_FIELD_WIDTH } from "./types";

{
  const mid = toSpadlCoords(60, 40, 120, 80);
  assert.ok(Math.abs(mid.x - SPADL_FIELD_LENGTH / 2) < 1e-9);
  assert.ok(Math.abs(mid.y - SPADL_FIELD_WIDTH / 2) < 1e-9);
}

{
  const sample = loadBundledStatsBombSample();
  assert.equal(sample.source, "statsbomb_open_data_shaped");
  assert.ok(sample.events.length >= 6);
  assert.ok(parseStatsBombSample(sample));

  const spadl = statsBombEventsToSpadl(sample);
  assert.ok(spadl.length >= 5, "subset maps to SPADL actions");
  assert.ok(spadl.every((a) => a.startX >= 0 && a.startX <= SPADL_FIELD_LENGTH));
  assert.ok(spadl.some((a) => a.typeName === "pass"));
  assert.ok(spadl.some((a) => a.typeName === "dribble" || a.typeName === "cross"));

  const report = runOfflineVaepXtPipeline(sample);
  assert.equal(report.spadlCount, spadl.length);
  assert.equal(report.xt.grid, "12x8_foundation");
  assert.equal(report.vaep.status, "foundation_pending");
  assert.ok(report.xt.actions.length === spadl.length);
  assert.ok(report.xt.totalPositiveDelta >= 0);

  // Progressive pass should gain xT on foundation grid.
  const progressive = report.xt.actions.find((row) => row.deltaXt > 0);
  assert.ok(progressive, "offline sample has at least one +ΔxT");
}

{
  const live = memberVaepInsightForMatch({});
  assert.equal(live.kind, "unavailable");

  const demo = memberVaepInsightForMatch({
    showOfflineSample: true,
    sample: loadBundledStatsBombSample(),
  });
  assert.equal(demo.kind, "offline_sample");
  if (demo.kind === "offline_sample") {
    assert.ok(demo.report.spadlCount > 0);
  }
}

{
  // Attack third cell > defensive third cell
  assert.ok(foundationXtAt(95, 34) > foundationXtAt(20, 34));
}

console.log("socceraction-vaep selftest OK", {
  sampleId: loadBundledStatsBombSample().sampleId,
  spadl: statsBombEventsToSpadl(loadBundledStatsBombSample()).length,
});
