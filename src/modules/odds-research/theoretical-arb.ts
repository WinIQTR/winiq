import { detectOneXTwoArbitrage } from "@/modules/bankroll-backtest/arbitrage";

import { THEORETICAL_ARB_DISCLOSURE } from "./config";
import { linesEqual, round } from "./normalize";
import type {
  OddsQuote,
  TheoreticalArbLeg,
  TheoreticalArbSignal,
} from "./types";

const MATCH_RESULT_HOME = new Set([
  "match_result_home",
  "home",
  "1",
]);
const MATCH_RESULT_DRAW = new Set([
  "match_result_draw",
  "draw",
  "x",
]);
const MATCH_RESULT_AWAY = new Set([
  "match_result_away",
  "away",
  "2",
]);

function classifyOneXTwoSelection(
  selectionKey: string,
): "home" | "draw" | "away" | null {
  const key = selectionKey.trim().toLowerCase();
  if (MATCH_RESULT_HOME.has(key) || key.endsWith("_home")) return "home";
  if (MATCH_RESULT_DRAW.has(key) || key.endsWith("_draw")) return "draw";
  if (MATCH_RESULT_AWAY.has(key) || key.endsWith("_away")) return "away";
  return null;
}

function bestLeg(
  quotes: readonly OddsQuote[],
  outcome: "home" | "draw" | "away",
): TheoreticalArbLeg | null {
  const candidates = quotes.filter((quote) => {
    const kind = classifyOneXTwoSelection(quote.selectionKey);
    return kind === outcome && quote.decimalOdds > 1;
  });
  if (!candidates.length) return null;

  let best = candidates[0];
  for (const quote of candidates) {
    if (quote.decimalOdds > best.decimalOdds) best = quote;
  }

  return {
    selectionKey: best.selectionKey,
    selectionName: best.selectionName,
    decimalOdds: best.decimalOdds,
    bookmakerId: best.bookmakerId,
    bookmakerName: best.bookmakerName,
    sourceUpdatedAt: best.sourceUpdatedAt,
    capturedAt: best.capturedAt,
  };
}

function emptyArb(blockedReason: string): TheoreticalArbSignal {
  return {
    present: false,
    label: null,
    impliedTotal: Number.POSITIVE_INFINITY,
    legs: [],
    disclosure: THEORETICAL_ARB_DISCLOSURE,
    blockedReason,
  };
}

/**
 * Theoretical 1X2 arb from best odds only.
 * Same match/market/line/time window; incomplete or mixed lines → no arb.
 * Wording: only “teorik arbitraj adayı” — never guaranteed profit.
 */
export function detectTheoreticalOneXTwoArb(options: {
  matchId: number;
  marketKey: string;
  quotes: readonly OddsQuote[];
  /** When false, any leg is stale → no arb. */
  allLegsFresh: boolean;
}): TheoreticalArbSignal {
  const marketQuotes = options.quotes.filter(
    (quote) =>
      quote.matchId === options.matchId &&
      quote.marketKey === options.marketKey &&
      quote.decimalOdds > 1,
  );

  if (!marketQuotes.length) {
    return emptyArb("1X2 oranları eksik");
  }

  // All 1X2 legs must share the same line (usually null).
  const line0 = marketQuotes[0].line;
  if (!marketQuotes.every((quote) => linesEqual(quote.line, line0))) {
    return emptyArb("Seçim satırları (line) farklı — arbitraj hesaplanmaz");
  }

  if (!options.allLegsFresh) {
    return emptyArb("Güncel değil — teorik arbitraj sinyali kapalı");
  }

  const home = bestLeg(marketQuotes, "home");
  const draw = bestLeg(marketQuotes, "draw");
  const away = bestLeg(marketQuotes, "away");

  if (!home || !draw || !away) {
    return emptyArb("Eksik 1X2 bacağı — teorik arbitraj yok");
  }

  const detection = detectOneXTwoArbitrage({
    home: home.decimalOdds,
    draw: draw.decimalOdds,
    away: away.decimalOdds,
  });

  const impliedTotal = round(detection.impliedSum, 6);
  const legs = [home, draw, away];

  if (!detection.present) {
    return {
      present: false,
      label: null,
      impliedTotal,
      legs,
      disclosure: THEORETICAL_ARB_DISCLOSURE,
      blockedReason: null,
    };
  }

  return {
    present: true,
    label: "teorik arbitraj adayı",
    impliedTotal,
    legs,
    disclosure: THEORETICAL_ARB_DISCLOSURE,
    blockedReason: null,
  };
}

/** Pure formula helper for fixtures: impliedTotal = Σ 1/bestOdds. */
export function oneXTwoImpliedTotal(
  home: number,
  draw: number,
  away: number,
): number {
  return round(1 / home + 1 / draw + 1 / away, 6);
}
