/**
 * ProphitBet-inspired evaluation / publish filter (ideas only — reimplemented).
 *
 * Combines outcome intent, odds band, and probability floor so the same gate
 * can run on Special List chips, desk top-3, and coupon candidate rows.
 */

export type EvalOutcomeKey = "1" | "X" | "2" | "1X" | "12" | "X2" | "ANY";

export type EvalFilter = {
  /** Optional 1X2 / double-chance outcome gate. */
  outcome?: EvalOutcomeKey | null;
  /** Min decimal odds (fair or market). */
  minOdds?: number | null;
  /** When true, odds may equal minOdds; default false (strictly greater). */
  minOddsInclusive?: boolean;
  /** Max decimal odds. */
  maxOdds?: number | null;
  /** When true, odds may equal maxOdds; default false (strictly less). */
  maxOddsInclusive?: boolean;
  /** Minimum model probability on a 0–100 scale. */
  minProbability?: number | null;
  /** Maximum model probability on a 0–100 scale. */
  maxProbability?: number | null;
};

export type EvalFilterCandidate = {
  /** Normalized pick: 1 / X / 2 when known. */
  outcome?: EvalOutcomeKey | null;
  odds: number;
  /** 0–100 model probability for the selection. */
  probability: number;
};

export const PUBLISH_EVAL_PRESET: EvalFilter = {
  outcome: null,
  minOdds: 1.1,
  maxOdds: null,
  minProbability: 55,
  maxProbability: null,
};

export const CONSERVATIVE_EVAL_PRESET: EvalFilter = {
  outcome: null,
  minOdds: 1.2,
  maxOdds: 1.9,
  minProbability: 60,
  maxProbability: null,
};

/** Derive double-chance probabilities from H/D/A (0–1 or 0–100). */
export function doubleChanceProbabilities(
  home: number,
  draw: number,
  away: number,
): { oneX: number; oneTwo: number; xTwo: number } {
  const scale = home > 1 || draw > 1 || away > 1 ? 100 : 1;
  const h = home / scale;
  const d = draw / scale;
  const a = away / scale;
  return {
    oneX: (h + d) * scale,
    oneTwo: (h + a) * scale,
    xTwo: (d + a) * scale,
  };
}

function outcomeMatches(
  filter: EvalOutcomeKey | null | undefined,
  candidate: EvalOutcomeKey | null | undefined,
): boolean {
  if (!filter || filter === "ANY") return true;
  if (!candidate || candidate === "ANY") return false;
  if (filter === candidate) return true;
  if (filter === "1X") return candidate === "1" || candidate === "X" || candidate === "1X";
  if (filter === "12") return candidate === "1" || candidate === "2" || candidate === "12";
  if (filter === "X2") return candidate === "X" || candidate === "2" || candidate === "X2";
  return false;
}

export function passesEvalFilter(
  candidate: EvalFilterCandidate,
  filter: EvalFilter,
): boolean {
  if (!Number.isFinite(candidate.odds) || candidate.odds <= 1) return false;
  if (!Number.isFinite(candidate.probability) || candidate.probability <= 0) {
    return false;
  }

  if (!outcomeMatches(filter.outcome, candidate.outcome)) return false;

  if (filter.minOdds != null) {
    const ok = filter.minOddsInclusive
      ? candidate.odds >= filter.minOdds
      : candidate.odds > filter.minOdds;
    if (!ok) return false;
  }
  if (filter.maxOdds != null) {
    const ok = filter.maxOddsInclusive
      ? candidate.odds <= filter.maxOdds
      : candidate.odds < filter.maxOdds;
    if (!ok) return false;
  }
  if (filter.minProbability != null && candidate.probability < filter.minProbability) {
    return false;
  }
  if (filter.maxProbability != null && candidate.probability > filter.maxProbability) {
    return false;
  }
  return true;
}

export function filterByEvalFilter<T extends EvalFilterCandidate>(
  rows: readonly T[],
  filter: EvalFilter,
): T[] {
  return rows.filter((row) => passesEvalFilter(row, filter));
}

/** Map loose market selection text to EvalOutcomeKey when possible. */
export function inferEvalOutcome(
  selection: string | null | undefined,
): EvalOutcomeKey | null {
  if (!selection) return null;
  const value = selection.trim().toUpperCase();
  if (value === "1" || value === "HOME" || value === "H") return "1";
  if (value === "X" || value === "DRAW" || value === "D") return "X";
  if (value === "2" || value === "AWAY" || value === "A") return "2";
  if (value === "1X" || value === "HOME_OR_DRAW") return "1X";
  if (value === "12" || value === "HOME_OR_AWAY") return "12";
  if (value === "X2" || value === "DRAW_OR_AWAY") return "X2";
  return null;
}
