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

/** Client-side text filter for already-loaded Special List rows (no API calls). */
export function filterSpecialListBySearch(
  rows: SpecialListCandidate[],
  query: string,
): SpecialListCandidate[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((row) => {
    const prediction = row.prediction;
    return (
      prediction.homeTeam.toLowerCase().includes(q) ||
      prediction.awayTeam.toLowerCase().includes(q) ||
      prediction.leagueName.toLowerCase().includes(q) ||
      row.marketLabel.toLowerCase().includes(q) ||
      row.selection.toLowerCase().includes(q)
    );
  });
}
