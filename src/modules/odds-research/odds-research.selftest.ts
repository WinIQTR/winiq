/**
 * Fixture-only Oran Araştırması tests — no API key, no prediction engine.
 */
import { buildArchiveEntry, toArchiveRow } from "./archive";
import {
  filterOddsResearchRowsByMonthWindow,
  filterOddsResearchRowsByTimeScope,
  groupOddsResearchRowsByMatch,
  sortOddsResearchRowsByDeviation,
  sortOddsResearchRowsFutureFirst,
} from "./board-view";
import {
  DEFAULT_ODDS_RESEARCH_DAYS_AHEAD,
  DEFAULT_ODDS_RESEARCH_DAYS_BACK,
  filterOddsResearchRows,
  resolveOddsResearchTimeScope,
} from "./board-filters";
import {
  compareBookmakerToMarket,
  deviationPct,
  groupComparableQuotes,
  leaveOneOutMedian,
  marginNormalizedImpliedForBook,
  median,
} from "./compare";
import {
  DEFAULT_DONT_MISS_THRESHOLD_PCT,
  DEFAULT_ODDS_RESEARCH_CONFIG,
  INSUFFICIENT_BOOKS_MESSAGE,
  THEORETICAL_ARB_DISCLOSURE,
  resolveOddsResearchConfig,
} from "./config";
import {
  bookMarginNormalizedHoldPct,
  pickDontMissHighlights,
  piyasaTutmaOlasiligiPct,
  qualifiesDontMiss,
} from "./dont-miss";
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
import type { OddsQuote, OddsResearchBoard, OddsResearchRow } from "./types";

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

// --- board UX: sort by |% fark|, group by match, time scope, archive columns ---
function stubRow(
  partial: Partial<OddsResearchRow> &
    Pick<OddsResearchRow, "matchId" | "bestVsMedianPct" | "kickoffAt">,
): OddsResearchRow {
  return {
    matchId: partial.matchId,
    leagueName: partial.leagueName ?? "Test League",
    leagueApiId: partial.leagueApiId ?? 1,
    homeTeam: partial.homeTeam ?? `Home ${partial.matchId}`,
    awayTeam: partial.awayTeam ?? `Away ${partial.matchId}`,
    kickoffAt: partial.kickoffAt,
    marketKey: partial.marketKey ?? "match_result",
    marketName: partial.marketName ?? "Match Winner",
    selectionKey: partial.selectionKey ?? "home",
    selectionName: partial.selectionName ?? "HOME",
    line: partial.line ?? null,
    bestOdds: partial.bestOdds ?? 2,
    bestBookmakerName: partial.bestBookmakerName ?? "Book",
    bestBookmakerApiId: partial.bestBookmakerApiId ?? null,
    marketMedian: partial.marketMedian ?? 1.9,
    bestVsMedianPct: partial.bestVsMedianPct,
    bookmakerCount: partial.bookmakerCount ?? 5,
    oranSapmasi: partial.oranSapmasi ?? null,
    teorikArbitraj: partial.teorikArbitraj ?? null,
    movement: partial.movement ?? {
      open: null,
      last: null,
      preKickoffLast: null,
      changePctOpenToLast: null,
    },
    lastUpdateAt: partial.lastUpdateAt ?? null,
    freshness: partial.freshness ?? null,
    status: partial.status ?? "ok",
    statusMessage: partial.statusMessage ?? null,
    quotes: partial.quotes ?? [],
  };
}

const nowBoard = new Date("2026-12-03T12:00:00.000Z");
const uxRows = [
  stubRow({
    matchId: 1,
    bestVsMedianPct: 2,
    kickoffAt: new Date("2026-12-04T18:00:00.000Z"),
    marketKey: "btts",
    selectionKey: "no",
  }),
  stubRow({
    matchId: 1,
    bestVsMedianPct: 7.5,
    kickoffAt: new Date("2026-12-04T18:00:00.000Z"),
    marketKey: "match_result",
    selectionKey: "away",
  }),
  stubRow({
    matchId: 2,
    bestVsMedianPct: -5,
    kickoffAt: new Date("2026-12-05T18:00:00.000Z"),
    marketKey: "match_result",
    selectionKey: "home",
  }),
  stubRow({
    matchId: 3,
    bestVsMedianPct: 1,
    kickoffAt: new Date("2026-12-01T18:00:00.000Z"),
    marketKey: "match_result",
    selectionKey: "draw",
  }),
];

const sorted = sortOddsResearchRowsByDeviation(uxRows);
assert(sorted[0].bestVsMedianPct === 7.5, "highest |% fark| first");
assert(sorted[1].bestVsMedianPct === -5, "next by abs pct");
assert(Math.abs(sorted[0].bestVsMedianPct ?? 0) >= Math.abs(sorted[1].bestVsMedianPct ?? 0), "desc abs");

assert(DEFAULT_ODDS_RESEARCH_DAYS_AHEAD === 30, "default ahead ~1 month");
assert(DEFAULT_ODDS_RESEARCH_DAYS_BACK === 30, "default back recent past month");
assert(resolveOddsResearchTimeScope(null) === "all", "default scope = month window all");

const futureOnly = filterOddsResearchRowsByTimeScope(uxRows, "future", nowBoard);
assert(futureOnly.every((row) => row.kickoffAt.getTime() >= nowBoard.getTime()), "future scope");
assert(futureOnly.length === 3, "past kickoff excluded by future filter");

const futureFirst = sortOddsResearchRowsFutureFirst(uxRows, nowBoard);
assert(futureFirst[futureFirst.length - 1].matchId === 3, "past kickoff at bottom");
assert(
  futureFirst.slice(0, -1).every((row) => row.kickoffAt.getTime() >= nowBoard.getTime()),
  "future/current before past",
);

const monthWindow = filterOddsResearchRowsByMonthWindow(uxRows, {
  now: nowBoard,
  daysAhead: 30,
  daysBack: 30,
});
assert(monthWindow.length === uxRows.length, "month window keeps near past + upcoming");

const farPast = stubRow({
  matchId: 99,
  bestVsMedianPct: 20,
  kickoffAt: new Date("2026-01-01T18:00:00.000Z"),
});
const clipped = filterOddsResearchRowsByMonthWindow([...uxRows, farPast], {
  now: nowBoard,
  daysAhead: 30,
  daysBack: 30,
});
assert(clipped.every((row) => row.matchId !== 99), "far past outside month window");

const defaultBoardRows = filterOddsResearchRows(uxRows, {}, nowBoard);
assert(defaultBoardRows.length === 4, "default all keeps month-window rows");
assert(defaultBoardRows[defaultBoardRows.length - 1].matchId === 3, "default sorts past to bottom");

const matchGroups = groupOddsResearchRowsByMatch(uxRows, nowBoard);
assert(matchGroups.length === 3, "one group per match incl. past");
assert(matchGroups[matchGroups.length - 1].matchId === 3, "past match group at bottom");
assert(matchGroups[0].primary.bestVsMedianPct === 7.5, "group primary = max |deviation| among future");
assert(matchGroups[0].others.length === 1, "other markets nested");
assert(matchGroups[0].others[0].marketKey === "btts", "secondary market preserved");

const boardStub: OddsResearchBoard = {
  generatedAt: nowBoard,
  config: DEFAULT_ODDS_RESEARCH_CONFIG,
  coverageNotes: [],
  rows: sorted,
};
const archiveEntry = buildArchiveEntry({
  board: boardStub,
  filters: { timeScope: "all" },
  note: "ux-selftest",
  archivedAt: nowBoard,
});
assert(archiveEntry.rowCount === sorted.length, "archive row count");
assert(archiveEntry.note === "ux-selftest", "archive note");
const archivedRow = toArchiveRow(sorted[0]);
assert(archivedRow.matchId === sorted[0].matchId, "archive columns built");
assert(archivedRow.bestVsMedianPct === sorted[0].bestVsMedianPct, "archive keeps % fark");
assert(!("quotes" in archivedRow), "archive omits raw quotes");

// --- Kaçırma / dont-miss threshold + piyasa tutma olasılığı ---
assert(DEFAULT_DONT_MISS_THRESHOLD_PCT === 10, "default dont-miss ≥10%");
assert(
  DEFAULT_ODDS_RESEARCH_CONFIG.dontMissThresholdPct >
    DEFAULT_ODDS_RESEARCH_CONFIG.deviationLabelThresholdPct,
  "dont-miss threshold above normal sapma eşiği",
);

const resolvedDontMiss = resolveOddsResearchConfig({
  deviationLabelThresholdPct: 3,
  dontMissThresholdPct: 2,
});
assert(
  resolvedDontMiss.dontMissThresholdPct > resolvedDontMiss.deviationLabelThresholdPct,
  "resolve bumps dont-miss above sapma eşiği",
);

const homeQuotes = [
  quote({
    matchId: 50,
    marketKey: "match_result",
    selectionKey: "match_result_home",
    bookmakerId: 1,
    decimalOdds: 2.5,
  }),
  quote({
    matchId: 50,
    marketKey: "match_result",
    selectionKey: "match_result_draw",
    bookmakerId: 1,
    decimalOdds: 3.4,
  }),
  quote({
    matchId: 50,
    marketKey: "match_result",
    selectionKey: "match_result_away",
    bookmakerId: 1,
    decimalOdds: 2.8,
  }),
];
const holdHome = bookMarginNormalizedHoldPct({
  selectionKey: "match_result_home",
  quotes: homeQuotes,
  bookmakerId: 1,
  matchId: 50,
  marketKey: "match_result",
  line: null,
});
assert(holdHome != null, "margin-normalized hold present");
assert(holdHome! > 0 && holdHome! < 100, "hold pct in (0,100)");
const rawImpliedHome = (1 / 2.5) * 100;
assert(
  Math.abs(holdHome! - rawImpliedHome) > 0.05,
  "normalized hold differs from raw 1/odds (margin removed)",
);
const holdSum =
  (bookMarginNormalizedHoldPct({
    selectionKey: "match_result_home",
    quotes: homeQuotes,
    bookmakerId: 1,
    matchId: 50,
    marketKey: "match_result",
    line: null,
  }) ?? 0) +
  (bookMarginNormalizedHoldPct({
    selectionKey: "match_result_draw",
    quotes: homeQuotes,
    bookmakerId: 1,
    matchId: 50,
    marketKey: "match_result",
    line: null,
  }) ?? 0) +
  (bookMarginNormalizedHoldPct({
    selectionKey: "match_result_away",
    quotes: homeQuotes,
    bookmakerId: 1,
    matchId: 50,
    marketKey: "match_result",
    line: null,
  }) ?? 0);
assert(Math.abs(holdSum - 100) < 0.2, "1X2 hold pcts sum ~100");

const serious = stubRow({
  matchId: 50,
  bestVsMedianPct: 12.5,
  kickoffAt: new Date("2026-12-10T18:00:00.000Z"),
  marketKey: "match_result",
  selectionKey: "match_result_home",
  selectionName: "MS 1",
  bestOdds: 2.5,
  bestBookmakerName: "Book 1",
  marketMedian: 2.2,
  quotes: [
    quote({
      matchId: 50,
      marketKey: "match_result",
      selectionKey: "match_result_home",
      bookmakerId: 1,
      decimalOdds: 2.5,
      bookmakerName: "Book 1",
    }),
  ],
  status: "ok",
});
const drawSibling = stubRow({
  matchId: 50,
  bestVsMedianPct: 1,
  kickoffAt: new Date("2026-12-10T18:00:00.000Z"),
  marketKey: "match_result",
  selectionKey: "match_result_draw",
  quotes: [
    quote({
      matchId: 50,
      marketKey: "match_result",
      selectionKey: "match_result_draw",
      bookmakerId: 1,
      decimalOdds: 3.4,
    }),
  ],
});
const awaySibling = stubRow({
  matchId: 50,
  bestVsMedianPct: 2,
  kickoffAt: new Date("2026-12-10T18:00:00.000Z"),
  marketKey: "match_result",
  selectionKey: "match_result_away",
  quotes: [
    quote({
      matchId: 50,
      marketKey: "match_result",
      selectionKey: "match_result_away",
      bookmakerId: 1,
      decimalOdds: 2.8,
    }),
  ],
});
const mild = stubRow({
  matchId: 51,
  bestVsMedianPct: 4,
  kickoffAt: new Date("2026-12-11T18:00:00.000Z"),
  status: "ok",
});
const staleSerious = stubRow({
  matchId: 52,
  bestVsMedianPct: 20,
  kickoffAt: new Date("2026-12-12T18:00:00.000Z"),
  status: "stale",
});

assert(qualifiesDontMiss(serious, 10) === true, "≥10% qualifies");
assert(qualifiesDontMiss(mild, 10) === false, "below threshold excluded");
assert(qualifiesDontMiss(staleSerious, 10) === false, "stale excluded");

const holdFromSiblings = piyasaTutmaOlasiligiPct(serious, [drawSibling, awaySibling]);
assert(holdFromSiblings != null, "sibling market quotes → tutma olasılığı");
assert(
  Math.abs((holdFromSiblings ?? 0) - (holdHome ?? 0)) < 0.15,
  "board tutma matches book margin normalize",
);

const stronger = stubRow({
  matchId: 60,
  bestVsMedianPct: 18,
  kickoffAt: new Date("2026-12-13T18:00:00.000Z"),
  status: "ok",
});
const mid = stubRow({
  matchId: 61,
  bestVsMedianPct: -11,
  kickoffAt: new Date("2026-12-14T18:00:00.000Z"),
  status: "ok",
});
const picks = pickDontMissHighlights(
  [mild, mid, stronger, serious, drawSibling, awaySibling, staleSerious],
  {
    thresholdPct: 10,
    max: 3,
  },
);
assert(picks.length === 3, "top N stack (3)");
assert(picks[0].deviationAbsPct === 18, "strongest |deviation| first");
assert(picks[1].deviationAbsPct === 12.5, "next strongest");
assert(picks[2].deviationAbsPct === 11, "third by abs");
assert(
  picks.every((item) => item.deviationAbsPct >= 10),
  "all picks meet dont-miss threshold",
);
const seriousPick = picks.find((item) => item.row.matchId === 50);
assert(seriousPick != null, "serious row in top stack");
assert(
  seriousPick!.tutmaOlasiligiPct != null,
  "probability display available on complete market",
);
assert(
  Math.abs((seriousPick!.tutmaOlasiligiPct ?? 0) - (holdHome ?? 0)) < 0.15,
  "highlight tutma matches margin-normalized hold",
);

console.log("odds-research.selftest: ok");
