import assert from "node:assert/strict";

import { runOddsApiMockHarness } from "./harness";
import {
  isOddsApiMockMode,
  loadOddsApiMockFixture,
  mockFetchEventOddsSnapshot,
} from "./mock-client";
import { mockFixtureToOddsQuotes } from "./to-odds-quotes";
import { validateMockFixture } from "./validate";
import { ODDS_API_MOCK_CONTRACT_VERSION } from "./types";

{
  assert.equal(
    isOddsApiMockMode({ ODDS_API_MOCK: "1" } as NodeJS.ProcessEnv),
    true,
  );
  assert.equal(
    isOddsApiMockMode({ ODDS_API_MOCK: "0" } as NodeJS.ProcessEnv),
    false,
  );
}

{
  const fixture = loadOddsApiMockFixture();
  assert.equal(fixture.meta.contractVersion, ODDS_API_MOCK_CONTRACT_VERSION);
  assert.equal(fixture.meta.mode, "mock");
  const validation = validateMockFixture(fixture);
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));

  const quotes = mockFixtureToOddsQuotes(fixture);
  assert.ok(quotes.length >= 15, "available lines mapped");
  assert.ok(quotes.every((q) => q.source === "ODDS_API_MOCK"));
  assert.ok(
    quotes.every((q) => q.decimalOdds > 1),
    "no invalid odds",
  );
  assert.ok(
    !quotes.some((q) => q.bookmakerName === "suspendedbk"),
    "unavailable lines excluded",
  );

  const homeBucket = quotes.filter(
    (q) =>
      q.marketKey === "match_result" && q.selectionKey === "match_result_home",
  );
  assert.ok(homeBucket.length >= 5, "enough books for home moneyline");

  const report = runOddsApiMockHarness(fixture);
  assert.equal(report.mode, "mock");
  assert.equal(report.contractOk, true);
  assert.ok(report.comparableBuckets >= 2);
  assert.ok(report.oranSapmasiCount >= 1, "outlierbk should flag oran sapması");
  const outlier = report.rows.find((row) => row.bookmaker === "outlierbk");
  assert.ok(outlier?.isOranSapmasi, "outlier flagged");
}

{
  const bad = validateMockFixture({
    meta: { contractVersion: "wrong", mode: "live", winiqMatchId: 1 },
    snapshot: { event_id: "x", as_of_ts_ms: 1, items: [] },
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.some((i) => i.path.includes("contractVersion")));
}

async function runAsyncChecks() {
  await assert.rejects(
    () =>
      mockFetchEventOddsSnapshot({
        env: { ODDS_API_MOCK: "0" },
      }),
    /ODDS_API_MOCK=1/,
  );

  const fixture = await mockFetchEventOddsSnapshot({
    env: { ODDS_API_MOCK: "1" },
    eventId: "mock-event-900001",
  });
  assert.equal(fixture.snapshot.event_id, "mock-event-900001");
}

runAsyncChecks()
  .then(() => {
    console.log("odds-api-mock selftest OK", {
      contract: ODDS_API_MOCK_CONTRACT_VERSION,
      quotes: mockFixtureToOddsQuotes(loadOddsApiMockFixture()).length,
      oranSapmasi: runOddsApiMockHarness().oranSapmasiCount,
    });
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
