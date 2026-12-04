import {
  getPredictionReasons,
  type DashboardPrediction,
} from "@/lib/prediction-dashboard-shared";

import type { ProphitWhyDriver } from "./types";

/**
 * Light “feature importance / neden” surface from existing model signals.
 * No tree/Gini training — ranks available rating deltas + top-pick strength.
 */
export function buildPredictionWhyDrivers(
  prediction: DashboardPrediction,
  limit = 3,
): ProphitWhyDriver[] {
  const drivers: ProphitWhyDriver[] = [];

  const top = prediction.topPicks[0];
  if (top) {
    drivers.push({
      key: "top_pick",
      label: "Top pick",
      detail: `${top.market} · ${top.selection} (${top.probability.toFixed(0)}%)`,
      weight: Math.min(100, top.reliabilityScore || top.probability),
    });
  }

  const pairs: Array<{
    key: string;
    label: string;
    home: number | null;
    away: number | null;
  }> = [
    {
      key: "strength",
      label: "Overall strength",
      home: prediction.homeRating,
      away: prediction.awayRating,
    },
    {
      key: "form",
      label: "Form",
      home: prediction.homeForm,
      away: prediction.awayForm,
    },
    {
      key: "attack",
      label: "Attack",
      home: prediction.homeAttack,
      away: prediction.awayAttack,
    },
    {
      key: "defense",
      label: "Defense",
      home: prediction.homeDefense,
      away: prediction.awayDefense,
    },
  ];

  for (const pair of pairs) {
    if (pair.home == null || pair.away == null) continue;
    const delta = pair.home - pair.away;
    if (Math.abs(delta) < 5) continue;
    const leader = delta > 0 ? prediction.homeTeam : prediction.awayTeam;
    drivers.push({
      key: pair.key,
      label: pair.label,
      detail: `${leader} +${Math.abs(delta).toFixed(0)}`,
      weight: Math.min(95, 40 + Math.abs(delta)),
    });
  }

  // Fall back to structured reasons when rating fields are sparse.
  if (drivers.length < 2) {
    for (const reason of getPredictionReasons(prediction).slice(0, limit)) {
      drivers.push({
        key: reason.label.toLowerCase().replace(/\s+/g, "_"),
        label: reason.label,
        detail: reason.description,
        weight: reason.tone === "POSITIVE" ? 70 : 50,
      });
    }
  }

  return drivers
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit);
}

export type ValueWhyInput = {
  market: string;
  selection: string;
  expectedValue?: number | null;
  marketEdge?: number | null;
  confidenceScore: number;
  modelOdds?: number | null;
  bestOdds?: number | null;
  probabilityGap?: number | null;
};

export function buildValueWhyDrivers(
  input: ValueWhyInput,
  limit = 3,
): ProphitWhyDriver[] {
  const drivers: ProphitWhyDriver[] = [];

  drivers.push({
    key: "selection",
    label: "Selection",
    detail: `${input.market} · ${input.selection}`,
    weight: Math.min(100, input.confidenceScore),
  });

  if (input.expectedValue != null && input.expectedValue > 0) {
    drivers.push({
      key: "ev",
      label: "Expected value",
      detail: `+${input.expectedValue.toFixed(1)}%`,
      weight: Math.min(98, 50 + input.expectedValue),
    });
  }

  if (input.marketEdge != null && input.marketEdge > 0) {
    drivers.push({
      key: "edge",
      label: "Market edge",
      detail: `+${input.marketEdge.toFixed(1)} pp`,
      weight: Math.min(96, 45 + input.marketEdge * 3),
    });
  }

  if (
    input.bestOdds != null &&
    input.modelOdds != null &&
    input.modelOdds > 0 &&
    input.bestOdds > input.modelOdds
  ) {
    const premium = ((input.bestOdds / input.modelOdds) - 1) * 100;
    drivers.push({
      key: "odds_premium",
      label: "Odds premium",
      detail: `+${premium.toFixed(1)}% vs model`,
      weight: Math.min(90, 40 + premium),
    });
  }

  if (input.probabilityGap != null && input.probabilityGap > 0) {
    drivers.push({
      key: "prob_gap",
      label: "Probability gap",
      detail: `+${input.probabilityGap.toFixed(1)} pp vs market`,
      weight: Math.min(92, 42 + input.probabilityGap),
    });
  }

  return drivers
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit);
}
