import {
  evaluateOddsFreshness,
  resolveAllowedSourceOddsAgeMinutes,
} from "@/modules/value-bet-engine/odds-freshness";

import { STALE_MESSAGE } from "./config";
import type { FreshnessState, OddsQuote } from "./types";

export function evaluateResearchFreshness(options: {
  now: Date;
  kickoffAt: Date;
  sourceUpdatedAt: Date;
  capturedAt: Date;
  maximumCaptureAgeMinutes: number;
}): FreshnessState {
  const result = evaluateOddsFreshness(options);
  const isFresh = result.sourceIsFresh && result.captureIsFresh;
  return {
    isFresh,
    label: isFresh ? "Güncel" : STALE_MESSAGE,
    minutesUntilKickoff: result.minutesUntilKickoff,
    sourceOddsAgeMinutes: result.sourceOddsAgeMinutes,
    captureAgeMinutes: result.captureAgeMinutes,
    allowedSourceOddsAgeMinutes: result.allowedSourceOddsAgeMinutes,
  };
}

export function quotesAreComparable(
  quotes: readonly OddsQuote[],
  windowMs: number,
): boolean {
  if (quotes.length === 0) return false;
  const times = quotes.map((quote) => quote.sourceUpdatedAt.getTime());
  const min = Math.min(...times);
  const max = Math.max(...times);
  return max - min <= windowMs;
}

export function latestQuoteTime(quotes: readonly OddsQuote[]): Date | null {
  if (!quotes.length) return null;
  let latest = quotes[0].sourceUpdatedAt;
  for (const quote of quotes) {
    if (quote.sourceUpdatedAt.getTime() > latest.getTime()) {
      latest = quote.sourceUpdatedAt;
    }
  }
  return latest;
}

export { resolveAllowedSourceOddsAgeMinutes };
