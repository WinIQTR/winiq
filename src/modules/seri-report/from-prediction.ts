import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import { formatStreakFact, type StreakFact } from "@/lib/team-streak-facts-shared";

import { buildSeriMatchReport } from "./build-report";
import type { SeriMatchReport } from "./types";

export function buildSeriReportFromPrediction(options: {
  prediction: DashboardPrediction;
  hasPublishedPrediction: boolean;
  streakFacts?: StreakFact[];
  t?: (source: string) => string;
}): SeriMatchReport {
  const { prediction, hasPublishedPrediction } = options;
  const t = options.t ?? ((s: string) => s);
  const primary = prediction.topPicks[0] ?? null;
  const streakSummaries = (options.streakFacts ?? [])
    .slice(0, 2)
    .map((fact) => formatStreakFact(fact, t));

  return buildSeriMatchReport({
    homeTeam: prediction.homeTeam,
    awayTeam: prediction.awayTeam,
    leagueName: prediction.leagueName,
    hasPublishedPrediction,
    homeProbability: prediction.homeProbability,
    drawProbability: prediction.drawProbability,
    awayProbability: prediction.awayProbability,
    predictedProbability: prediction.predictedProbability,
    confidenceScore: prediction.confidenceScore,
    confidenceLevel: prediction.confidenceLevel,
    ratingEdge: prediction.ratingEdge,
    expectedHomeGoals: prediction.expectedHomeGoals,
    expectedAwayGoals: prediction.expectedAwayGoals,
    primaryMarket: primary?.market ?? null,
    primarySelection: primary?.selection ?? prediction.predictedOutcome,
    primaryProbability: primary?.probability ?? null,
    primaryFairOdds: primary?.fairOdds ?? null,
    primaryReliability: primary?.reliabilityScore ?? null,
    streakSummaries,
    warnings: prediction.warnings,
  });
}
