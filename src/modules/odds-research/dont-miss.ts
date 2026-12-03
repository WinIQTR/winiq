/**
 * “Kaçırma” / serious oran sapması highlight — market implied only.
 * Never touches the prediction model.
 */
import { rowDeviationAbs } from "./board-view";
import { DEFAULT_DONT_MISS_THRESHOLD_PCT } from "./config";
import {
  linesEqual,
  normalizeImpliedByBookMargin,
  round,
} from "./normalize";
import type { OddsQuote, OddsResearchConfig, OddsResearchRow } from "./types";

export { DEFAULT_DONT_MISS_THRESHOLD_PCT };
export const DEFAULT_DONT_MISS_MAX = 3;

export type DontMissHighlight = {
  row: OddsResearchRow;
  /** Absolute % fark used for ranking / threshold. */
  deviationAbsPct: number;
  /**
   * Margin-normalized implied hold % for this selection within the book/market
   * (piyasa / implied — not a model prediction). Null when the market set is incomplete.
   */
  tutmaOlasiligiPct: number | null;
};

export function resolveDontMissThresholdPct(
  config: Pick<OddsResearchConfig, "dontMissThresholdPct" | "deviationLabelThresholdPct">,
): number {
  const configured = config.dontMissThresholdPct;
  if (Number.isFinite(configured) && configured > 0) return configured;
  // Always above normal sapma eşiği when misconfigured.
  return Math.max(DEFAULT_DONT_MISS_THRESHOLD_PCT, config.deviationLabelThresholdPct + 5);
}

export function qualifiesDontMiss(
  row: OddsResearchRow,
  thresholdPct: number,
): boolean {
  if (row.status !== "ok") return false;
  if (!(thresholdPct > 0)) return false;
  return rowDeviationAbs(row) >= thresholdPct;
}

/**
 * For one bookmaker: mutually exclusive outcomes in the same market+line →
 * margin-normalized implied for `selectionKey`.
 */
export function bookMarginNormalizedHoldPct(options: {
  selectionKey: string;
  quotes: readonly OddsQuote[];
  bookmakerId: number;
  matchId: number;
  marketKey: string;
  line: number | null;
}): number | null {
  const { selectionKey, bookmakerId, matchId, marketKey, line } = options;
  const bySelection = new Map<string, number>();

  for (const quote of options.quotes) {
    if (quote.bookmakerId !== bookmakerId) continue;
    if (quote.matchId !== matchId) continue;
    if (quote.marketKey !== marketKey) continue;
    if (!linesEqual(quote.line, line)) continue;
    if (!(quote.decimalOdds > 1)) continue;
    const key = quote.selectionKey.trim().toLowerCase();
    const prev = bySelection.get(key);
    if (prev == null || quote.decimalOdds > prev) {
      bySelection.set(key, quote.decimalOdds);
    }
  }

  if (bySelection.size < 2) return null;
  const want = selectionKey.trim().toLowerCase();
  if (!bySelection.has(want)) return null;

  const keys = [...bySelection.keys()];
  const odds = keys.map((key) => bySelection.get(key)!);
  try {
    const normalized = normalizeImpliedByBookMargin(odds);
    const idx = keys.indexOf(want);
    if (idx < 0) return null;
    return round(normalized[idx] * 100, 1);
  } catch {
    return null;
  }
}

/**
 * Piyasa tutma olasılığı: prefer the best-odds book for this selection;
 * else median across books that quote a complete mutually exclusive set.
 */
export function piyasaTutmaOlasiligiPct(
  row: OddsResearchRow,
  siblingRows: readonly OddsResearchRow[] = [],
): number | null {
  const poolRows = [
    row,
    ...siblingRows.filter(
      (other) =>
        other.matchId === row.matchId &&
        other.marketKey === row.marketKey &&
        linesEqual(other.line, row.line),
    ),
  ];
  const allQuotes = poolRows.flatMap((entry) => entry.quotes);
  if (!allQuotes.length) return null;

  const preferBookId =
    row.oranSapmasi?.subjectBookmakerId ??
    row.quotes.find((q) => q.bookmakerName === row.bestBookmakerName)?.bookmakerId ??
    row.quotes.reduce<{ id: number | null; odds: number }>(
      (best, quote) =>
        quote.decimalOdds > best.odds
          ? { id: quote.bookmakerId, odds: quote.decimalOdds }
          : best,
      { id: null, odds: 0 },
    ).id;

  if (preferBookId != null) {
    const preferred = bookMarginNormalizedHoldPct({
      selectionKey: row.selectionKey,
      quotes: allQuotes,
      bookmakerId: preferBookId,
      matchId: row.matchId,
      marketKey: row.marketKey,
      line: row.line,
    });
    if (preferred != null) return preferred;
  }

  const bookIds = [...new Set(allQuotes.map((quote) => quote.bookmakerId))];
  const samples: number[] = [];
  for (const bookId of bookIds) {
    const pct = bookMarginNormalizedHoldPct({
      selectionKey: row.selectionKey,
      quotes: allQuotes,
      bookmakerId: bookId,
      matchId: row.matchId,
      marketKey: row.marketKey,
      line: row.line,
    });
    if (pct != null) samples.push(pct);
  }
  if (!samples.length) return null;
  samples.sort((a, b) => a - b);
  const mid = Math.floor(samples.length / 2);
  if (samples.length % 2 === 0) {
    return round((samples[mid - 1] + samples[mid]) / 2, 1);
  }
  return samples[mid];
}

export function pickDontMissHighlights(
  rows: readonly OddsResearchRow[],
  options?: {
    thresholdPct?: number;
    max?: number;
  },
): DontMissHighlight[] {
  const thresholdPct =
    options?.thresholdPct != null && Number.isFinite(options.thresholdPct)
      ? options.thresholdPct
      : DEFAULT_DONT_MISS_THRESHOLD_PCT;
  const max =
    options?.max != null && Number.isInteger(options.max) && options.max > 0
      ? options.max
      : DEFAULT_DONT_MISS_MAX;

  const qualified = rows
    .filter((row) => qualifiesDontMiss(row, thresholdPct))
    .map((row) => ({
      row,
      deviationAbsPct: rowDeviationAbs(row),
      tutmaOlasiligiPct: piyasaTutmaOlasiligiPct(row, rows),
    }))
    .sort((a, b) => {
      const diff = b.deviationAbsPct - a.deviationAbsPct;
      if (diff !== 0) return diff;
      const kick = a.row.kickoffAt.getTime() - b.row.kickoffAt.getTime();
      if (kick !== 0) return kick;
      return a.row.matchId - b.row.matchId;
    });

  return qualified.slice(0, max);
}
