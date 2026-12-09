import {
  normalizeWeightMap,
  redistributeEnsembleWeights,
  type EnsembleWeightMap,
} from "@/modules/match-context-engine/ensemble-weights";

import type { SignalWeightKey } from "./constants";
import { SIGNAL_DEFAULT_WEIGHTS } from "./constants";

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function round(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Map rating-style 0–100 delta → 0–1 home advantage (0.5 = equal). */
export function ratingDeltaToUnit(delta: number | null, scale = 15): number | null {
  if (delta === null || !Number.isFinite(delta)) return null;
  return clamp(0.5 + delta / (2 * scale), 0, 1);
}

/** Logistic squash for unbounded edges → 0–1. */
export function sigmoidUnit(value: number, scale = 1): number {
  return 1 / (1 + Math.exp(-value / Math.max(scale, 1e-6)));
}

/**
 * Resolve Signal weights: drop unavailable positive signals, redistribute
 * their mass across remaining positive keys. Uncertainty stays a fixed
 * subtraction weight (not redistributed into).
 */
export function resolveSignalWeights(
  available: Partial<Record<SignalWeightKey, boolean>>,
): Record<SignalWeightKey, number> {
  const positiveKeys: SignalWeightKey[] = [
    "form",
    "strength",
    "xgShot",
    "squadXi",
    "injury",
    "oddsEdge",
    "h2h",
    "knowledgePool",
  ];

  const base: EnsembleWeightMap = {};
  for (const key of positiveKeys) {
    base[key] = SIGNAL_DEFAULT_WEIGHTS[key];
  }

  const disabled = positiveKeys.filter((key) => available[key] === false);
  const redistributed = normalizeWeightMap(
    redistributeEnsembleWeights(base, disabled),
  );

  const result = { ...SIGNAL_DEFAULT_WEIGHTS } as Record<SignalWeightKey, number>;
  for (const key of positiveKeys) {
    result[key] = redistributed[key] ?? 0;
  }
  // Uncertainty is always the fixed DRAFT subtraction weight when used.
  result.uncertainty =
    available.uncertainty === false ? 0 : SIGNAL_DEFAULT_WEIGHTS.uncertainty;
  return result;
}
