import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";

export type SpecialListRange = "day" | "week";
export type SpecialListDataSource = "LIVE" | "SNAPSHOT";

export type SpecialListCandidate = {
  prediction: DashboardPrediction;
  marketKey: string;
  marketLabel: string;
  selection: string;
  probability: number;
  fairOdds: number;
};

/**
 * Thresholds apply to the **selection probability** (0–100), not match-level
 * `prediction.confidenceScore` (poisson/data-quality 0–100).
 */
export function confidenceLabel(
  selectionProbability: number,
): "very-high" | "high" | "medium" | "low" {
  if (selectionProbability >= 80) return "very-high";
  if (selectionProbability >= 70) return "high";
  if (selectionProbability >= 55) return "medium";
  return "low";
}
