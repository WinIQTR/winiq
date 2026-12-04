import {
  doubleChanceProbabilities,
  inferEvalOutcome,
  passesEvalFilter,
  type EvalFilter,
  type EvalOutcomeKey,
} from "@/lib/eval-filter";
import {
  mapPublishedOddsToBandKey,
  MEMBER_ODDS_BAND_DEFS,
} from "@/lib/member-odds-bands";

import type {
  DoubleChancePick,
  ProphitFilterCandidate,
  ProphitFilterState,
  ProphitMarketMode,
  ProphitOddsBandKey,
  ProphitProbFloor,
} from "./types";
import { PROPHIT_PROB_FLOORS } from "./types";

export const DEFAULT_PROPHIT_FILTER: ProphitFilterState = {
  oddsBand: "ALL",
  probFloor: null,
  marketMode: "1x2",
};

export function parseProphitOddsBand(
  value: string | null | undefined,
): ProphitOddsBandKey {
  if (!value || value === "ALL") return "ALL";
  return MEMBER_ODDS_BAND_DEFS.some((b) => b.key === value)
    ? (value as ProphitOddsBandKey)
    : "ALL";
}

export function parseProphitProbFloor(
  value: string | number | null | undefined,
): ProphitProbFloor {
  if (value == null || value === "" || value === "ALL") return null;
  const n = typeof value === "number" ? value : Number(value);
  return (PROPHIT_PROB_FLOORS as readonly number[]).includes(n)
    ? (n as (typeof PROPHIT_PROB_FLOORS)[number])
    : null;
}

export function prophitStateToEvalFilter(
  state: ProphitFilterState,
): EvalFilter {
  const band =
    state.oddsBand === "ALL"
      ? null
      : MEMBER_ODDS_BAND_DEFS.find((item) => item.key === state.oddsBand);

  return {
    outcome: null,
    minOdds: band?.minInclusive ?? null,
    minOddsInclusive: true,
    maxOdds: band?.maxInclusive ?? null,
    maxOddsInclusive: true,
    minProbability: state.probFloor,
    maxProbability: null,
  };
}

export function passesProphitFilter(
  candidate: ProphitFilterCandidate,
  state: ProphitFilterState,
): boolean {
  const odds = candidate.odds;
  const probability = candidate.probability;
  if (odds == null || !Number.isFinite(odds) || odds <= 1) {
    // No odds → only fail when an odds band is selected.
    if (state.oddsBand !== "ALL") return false;
  } else if (state.oddsBand !== "ALL") {
    if (mapPublishedOddsToBandKey(odds) !== state.oddsBand) return false;
  }

  if (probability == null || !Number.isFinite(probability)) {
    if (state.probFloor != null) return false;
    return true;
  }

  return passesEvalFilter(
    {
      odds: odds && odds > 1 ? odds : 1.01,
      probability,
      outcome: candidate.outcome ?? null,
    },
    {
      ...prophitStateToEvalFilter(state),
      // Odds already gated via band key when set.
      minOdds: null,
      maxOdds: null,
    },
  );
}

export function filterByProphitFilter<T extends ProphitFilterCandidate>(
  rows: readonly T[],
  state: ProphitFilterState,
): T[] {
  return rows.filter((row) => passesProphitFilter(row, state));
}

/** Pick the strongest double-chance line from 1X2 model probs (0–100). */
export function bestDoubleChancePick(
  home: number,
  draw: number,
  away: number,
): DoubleChancePick {
  const dc = doubleChanceProbabilities(home, draw, away);
  const options: DoubleChancePick[] = [
    { key: "1X", label: "1X", probability: dc.oneX },
    { key: "12", label: "12", probability: dc.oneTwo },
    { key: "X2", label: "X2", probability: dc.xTwo },
  ];
  options.sort((a, b) => b.probability - a.probability);
  return options[0]!;
}

export function outcomeForMarketMode(
  selection: string | null | undefined,
  mode: ProphitMarketMode,
  probs?: { home: number; draw: number; away: number },
): { selection: string; outcome: EvalOutcomeKey | null; probability: number | null } {
  if (mode === "1x2") {
    return {
      selection: selection?.trim() || "—",
      outcome: inferEvalOutcome(selection),
      probability: null,
    };
  }

  if (probs) {
    const best = bestDoubleChancePick(probs.home, probs.draw, probs.away);
    return {
      selection: best.label,
      outcome: best.key,
      probability: best.probability,
    };
  }

  const inferred = inferEvalOutcome(selection);
  if (inferred === "1") return { selection: "1X", outcome: "1X", probability: null };
  if (inferred === "2") return { selection: "X2", outcome: "X2", probability: null };
  if (inferred === "X") return { selection: "1X", outcome: "1X", probability: null };
  if (inferred === "1X" || inferred === "12" || inferred === "X2") {
    return { selection: inferred, outcome: inferred, probability: null };
  }
  return {
    selection: selection?.trim() || "—",
    outcome: inferred,
    probability: null,
  };
}

export function isMatchResultMarket(market: string | null | undefined): boolean {
  if (!market) return false;
  return /match\s*result|1x2|full\s*time|maç\s*sonucu/i.test(market);
}
