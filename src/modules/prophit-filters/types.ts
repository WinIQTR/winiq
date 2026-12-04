/**
 * ProphitBet-inspired member filters (ideas only — no DRL / desktop GUI fork).
 * Odds-band × model-probability floors + 1X2 ↔ double-chance view mode.
 */

import type { EvalOutcomeKey } from "@/lib/eval-filter";
import type { MEMBER_ODDS_BAND_DEFS } from "@/lib/member-odds-bands";

export type ProphitOddsBandKey =
  | "ALL"
  | (typeof MEMBER_ODDS_BAND_DEFS)[number]["key"];

/** Model probability floor chips (ProphitBet “percentile” style thresholds). */
export const PROPHIT_PROB_FLOORS = [50, 60, 70, 80] as const;
export type ProphitProbFloor = (typeof PROPHIT_PROB_FLOORS)[number] | null;

export type ProphitMarketMode = "1x2" | "double_chance";

export type ProphitFilterState = {
  oddsBand: ProphitOddsBandKey;
  /** Minimum model probability 0–100; null = no floor. */
  probFloor: ProphitProbFloor;
  marketMode: ProphitMarketMode;
};

export type ProphitFilterCandidate = {
  odds: number | null;
  /** 0–100 model probability for the active selection. */
  probability: number | null;
  outcome?: EvalOutcomeKey | null;
};

export type DoubleChancePick = {
  key: "1X" | "12" | "X2";
  label: string;
  probability: number;
};

export type ProphitWhyDriver = {
  key: string;
  label: string;
  detail: string;
  weight: number;
};
