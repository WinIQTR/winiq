import {
  compareBookmakerToMarket,
  groupComparableQuotes,
} from "@/modules/odds-research/compare";
import { resolveOddsResearchConfig } from "@/modules/odds-research/config";

import { loadOddsApiMockFixture } from "./mock-client";
import { mockFixtureToOddsQuotes } from "./to-odds-quotes";
import { validateMockFixture } from "./validate";
import type {
  MockHarnessCompareRow,
  OddsApiMockFixtureFile,
} from "./types";

export type OddsApiMockHarnessReport = {
  mode: "mock";
  contractOk: boolean;
  contractIssues: Array<{ path: string; message: string }>;
  eventId: string;
  winiqMatchId: number;
  quoteCount: number;
  bookmakerKeys: string[];
  comparableBuckets: number;
  oranSapmasiCount: number;
  rows: MockHarnessCompareRow[];
  disclaimerTr: string;
  disclaimerEn: string;
};

export function runOddsApiMockHarness(
  fixture: OddsApiMockFixtureFile = loadOddsApiMockFixture(),
): OddsApiMockHarnessReport {
  const validation = validateMockFixture(fixture);
  const quotes = mockFixtureToOddsQuotes(fixture);
  const config = resolveOddsResearchConfig({ minBookmakers: 5 });
  const groups = groupComparableQuotes(quotes);
  const rows: MockHarnessCompareRow[] = [];

  for (const bucket of groups.values()) {
    for (const subject of bucket) {
      const signal = compareBookmakerToMarket(subject, bucket, config);
      rows.push({
        bookmaker: subject.bookmakerName,
        marketKey: subject.marketKey,
        selectionKey: subject.selectionKey,
        line: subject.line,
        odds: subject.decimalOdds,
        leaveOneOutMedian: signal.insufficientReason
          ? null
          : signal.leaveOneOutMedian,
        deviationPct: signal.insufficientReason ? null : signal.deviationPct,
        isOranSapmasi: signal.isOranSapmasi,
        bookmakerCount: signal.bookmakerCount,
      });
    }
  }

  rows.sort(
    (a, b) =>
      Math.abs(b.deviationPct ?? 0) - Math.abs(a.deviationPct ?? 0) ||
      a.bookmaker.localeCompare(b.bookmaker),
  );

  const bookmakerKeys = [
    ...new Set(fixture.snapshot.items.map((item) => item.bookmaker)),
  ].sort();

  return {
    mode: "mock",
    contractOk: validation.ok,
    contractIssues: validation.issues,
    eventId: fixture.snapshot.event_id,
    winiqMatchId: fixture.meta.winiqMatchId,
    quoteCount: quotes.length,
    bookmakerKeys,
    comparableBuckets: groups.size,
    oranSapmasiCount: rows.filter((row) => row.isOranSapmasi).length,
    rows,
    disclaimerTr:
      "odds-api OpenAPI mock harness — test/fixture only. Canlı oran kaynağı API-Football + Neon; ücretli odds vendor yok.",
    disclaimerEn:
      "odds-api OpenAPI mock harness — test/fixture only. Live odds remain API-Football + Neon; no paid odds vendor.",
  };
}
