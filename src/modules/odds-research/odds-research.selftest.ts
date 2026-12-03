/**
 * Fixture-only Oran Araştırması tests — no API key, no prediction engine.
 */
import {
  compareBookmakerToMarket,
  deviationPct,
  groupComparableQuotes,
  leaveOneOutMedian,
  marginNormalizedImpliedForBook,
  median,
} from "./compare";
import {
  DEFAULT_ODDS_RESEARCH_CONFIG,
  INSUFFICIENT_BOOKS_MESSAGE,
  THEORETICAL_ARB_DISCLOSURE,
} from "./config";
import { evaluateResearchFreshness, quotesAreComparable } from "./freshness";
import { summarizeOddsMovement } from "./movement";
import {
  comparisonKey,
  linesEqual,
  oddsSnapshotUniqueKey,
  parseDecimalOdds,
} from "./normalize";
import {
  detectTheoreticalOneXTwoArb,
  oneXTwoImpliedTotal,
} from "./theoretical-arb";
import type { OddsQuote } from "./types";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function quote(
  partial: Partial<OddsQuote> &
    Pick<
      OddsQuote,
      "matchId" | "marketKey" | "selectionKey" | "bookmakerId" | "decimalOdds"
    >,
): OddsQuote {
  const now = partial.sourceUpdatedAt ?? new Date("2026-12-03T12:00:00.000Z");
  return {
    matchId: partial.matchId,
    marketKey: partial.marketKey,
    marketName: partial.marketName ?? partial.marketKey,
    selectionKey: partial.selectionKey,
    selectionName: partial.selectionName ?? partial.selectionKey,
    line: partial.line ?? null,
    bookmakerId: partial.bookmakerId,
    bookmakerName: partial.bookmakerName ?? `Book ${partial.bookmakerId}`,
    decimalOdds: partial.decimalOdds,
    source: partial.source ?? "API_FOOTBALL",
    sourceUpdatedAt: now,
    capturedAt: partial.capturedAt ?? now,
  };
}

// --- normalize / formats ---
assert(parseDecimalOdds("2.10") === 2.1, "decimal parse");
assert(Math.abs((parseDecimalOdds("5/2") ?? 0) - 3.5) < 1e-9, "fractional→decimal");
assert(Math.abs((parseDecimalOdds("+150") ?? 0) - 2.5) < 1e-9, "american+→decimal");
assert(Math.abs((parseDecimalOdds("-200") ?? 0) - 1.5) < 1e-9, "american-→decimal");
assert(linesEqual(2.5, 2.5), "same line");
assert(!linesEqual(2.5, 3.5), "different lines");

// --- same market/line compare; different lines must not match ---
const over25 = [
  quote({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 2.5, bookmakerId: 1, decimalOdds: 1.9 }),
  quote({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 2.5, bookmakerId: 2, decimalOdds: 1.95 }),
  quote({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 2.5, bookmakerId: 3, decimalOdds: 2.0 }),
  quote({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 2.5, bookmakerId: 4, decimalOdds: 1.92 }),
  quote({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 2.5, bookmakerId: 5, decimalOdds: 1.88 }),
];
const over35 = quote({
  matchId: 1,
  marketKey: "total_goals",
  selectionKey: "over",
  line: 3.5,
  bookmakerId: 6,
  decimalOdds: 2.4,
});
const groups = groupComparableQuotes([...over25, over35]);
assert(groups.size === 2, "O2.5 and O3.5 must not share a bucket");
assert(
  comparisonKey({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 2.5 }) !==
    comparisonKey({ matchId: 1, marketKey: "total_goals", selectionKey: "over", line: 3.5 }),
  "comparison keys differ by line",
);

// --- margin normalize ---
const normalized = marginNormalizedImpliedForBook([2, 3.5, 3.8]);
const normSum = normalized.reduce((a, b) => a + b, 0);
assert(Math.abs(normSum - 1) < 1e-9, "margin-normalized implied sums to 1");
assert(normalized.every((p) => p > 0 && p < 1), "normalized probs in (0,1)");

// --- leave-one-out median ---
const peers = [1.9, 1.95, 2.0, 1.92, 1.88];
const loo = leaveOneOutMedian(2.2, peers);
assert(loo !== null, "loo median present");
assert(Math.abs((loo ?? 0) - median(peers)) < 1e-9, "loo median equals peer median");
assert(deviationPct(2.2, loo as number) > 0, "subject above median → positive %");

const config = { ...DEFAULT_ODDS_RESEARCH_CONFIG, minBookmakers: 5, deviationLabelThresholdPct: 3 };
const subjectHigh = over25[0];
// bump subject
const outlier = { ...subjectHigh, decimalOdds: 2.2, bookmakerId: 99, bookmakerName: "Outlier" };
const signal = compareBookmakerToMarket(outlier, [...over25, outlier], config);
assert(signal.bookmakerCount === 6, "book count includes subject");
assert(signal.insufficientReason === null, "enough books");
assert(signal.isOranSapmasi === true, "oran sapması when far from median");
assert(signal.label === "oran sapması", "label wording");

// --- min books ---
const few = over25.slice(0, 3);
const shortSignal = compareBookmakerToMarket(few[0], few, config);
assert(shortSignal.insufficientReason === INSUFFICIENT_BOOKS_MESSAGE, "min books message");
assert(shortSignal.isOranSapmasi === false, "no signal below threshold");

// --- stale ---
const kickoff = new Date("2026-12-03T18:00:00.000Z");
const nowNear = new Date("2026-12-03T17:30:00.000Z");
const staleSource = new Date("2026-12-01T12:00:00.000Z");
const stale = evaluateResearchFreshness({
  now: nowNear,
  kickoffAt: kickoff,
  sourceUpdatedAt: staleSource,
  capturedAt: staleSource,
  maximumCaptureAgeMinutes: 390,
});
assert(stale.isFresh === false, "stale when source too old near kickoff");
assert(stale.label === "Güncel değil", "stale label");

const fresh = evaluateResearchFreshness({
  now: nowNear,
  kickoffAt: kickoff,
  sourceUpdatedAt: new Date("2026-12-03T17:00:00.000Z"),
  capturedAt: new Date("2026-12-03T17:05:00.000Z"),
  maximumCaptureAgeMinutes: 390,
});
assert(fresh.isFresh === true, "fresh near kickoff with recent source");

assert(
  quotesAreComparable(over25, config.comparableWindowMs) === true,
  "same timestamp sample comparable",
);

// --- incomplete 1X2 no arb ---
const incomplete = detectTheoreticalOneXTwoArb({
  matchId: 10,
  marketKey: "match_result",
  allLegsFresh: true,
  quotes: [
    quote({ matchId: 10, marketKey: "match_result", selectionKey: "match_result_home", bookmakerId: 1, decimalOdds: 2.1 }),
    quote({ matchId: 10, marketKey: "match_result", selectionKey: "match_result_draw", bookmakerId: 1, decimalOdds: 3.2 }),
  ],
});
assert(incomplete.present === false, "incomplete 1X2 → no arb");
assert(incomplete.blockedReason?.includes("Eksik"), "incomplete reason");

// --- 3-way arb formula ---
const implied = oneXTwoImpliedTotal(2.2, 3.6, 4.0);
assert(implied < 1, "arb formula impliedTotal < 1");
const arbQuotes: OddsQuote[] = [];
for (let i = 1; i <= 5; i += 1) {
  arbQuotes.push(
    quote({ matchId: 11, marketKey: "match_result", selectionKey: "match_result_home", bookmakerId: i, decimalOdds: 2.2 }),
    quote({ matchId: 11, marketKey: "match_result", selectionKey: "match_result_draw", bookmakerId: i, decimalOdds: 3.6 }),
    quote({ matchId: 11, marketKey: "match_result", selectionKey: "match_result_away", bookmakerId: i, decimalOdds: 4.0 }),
  );
}
const arb = detectTheoreticalOneXTwoArb({
  matchId: 11,
  marketKey: "match_result",
  quotes: arbQuotes,
  allLegsFresh: true,
});
assert(arb.present === true, "theoretical arb present");
assert(arb.label === "teorik arbitraj adayı", "arb wording");
assert(arb.disclosure === THEORETICAL_ARB_DISCLOSURE, "arb disclosure");
assert(arb.legs.length === 3, "three legs");

const staleArb = detectTheoreticalOneXTwoArb({
  matchId: 11,
  marketKey: "match_result",
  quotes: arbQuotes,
  allLegsFresh: false,
});
assert(staleArb.present === false, "stale legs → no arb");

// mixed lines → no arb
const mixedLine = detectTheoreticalOneXTwoArb({
  matchId: 12,
  marketKey: "match_result",
  allLegsFresh: true,
  quotes: [
    quote({ matchId: 12, marketKey: "match_result", selectionKey: "match_result_home", bookmakerId: 1, decimalOdds: 2.2, line: null }),
    quote({ matchId: 12, marketKey: "match_result", selectionKey: "match_result_draw", bookmakerId: 1, decimalOdds: 3.6, line: 0 }),
    quote({ matchId: 12, marketKey: "match_result", selectionKey: "match_result_away", bookmakerId: 1, decimalOdds: 4.0, line: null }),
  ],
});
assert(mixedLine.present === false, "mixed lines block arb");

// --- upsert unique key (no dupes) ---
const keyA = oddsSnapshotUniqueKey({
  matchId: 1,
  bookmakerId: 8,
  sourceUpdatedAt: "2026-12-03T12:00:00.000Z",
});
const keyB = oddsSnapshotUniqueKey({
  matchId: 1,
  bookmakerId: 8,
  sourceUpdatedAt: new Date("2026-12-03T12:00:00.000Z"),
});
const keyC = oddsSnapshotUniqueKey({
  matchId: 1,
  bookmakerId: 8,
  sourceUpdatedAt: "2026-12-03T13:00:00.000Z",
});
assert(keyA === keyB, "same snapshot unique key");
assert(keyA !== keyC, "different sourceUpdatedAt → different key");

// --- movement observed change only ---
const moveQuotes = [
  quote({
    matchId: 1,
    marketKey: "match_result",
    selectionKey: "match_result_home",
    bookmakerId: 1,
    decimalOdds: 1.9,
    sourceUpdatedAt: new Date("2026-12-01T10:00:00.000Z"),
  }),
  quote({
    matchId: 1,
    marketKey: "match_result",
    selectionKey: "match_result_home",
    bookmakerId: 1,
    decimalOdds: 2.0,
    sourceUpdatedAt: new Date("2026-12-03T10:00:00.000Z"),
  }),
];
const movement = summarizeOddsMovement({
  quotes: moveQuotes,
  kickoffAt: new Date("2026-12-03T18:00:00.000Z"),
  bookmakerId: 1,
});
assert(movement.open?.decimalOdds === 1.9, "open odds");
assert(movement.last?.decimalOdds === 2.0, "last odds");
assert(movement.changePctOpenToLast !== null && movement.changePctOpenToLast > 0, "observed % change");

console.log("odds-research.selftest: ok");
