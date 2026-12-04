import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import { formatStreakFact, type StreakFact } from "@/lib/team-streak-facts-shared";

import { buildSeriMatchReport } from "./build-report";
import type { SeriFormRow, SeriMatchReport } from "./types";

export function buildSeriReportFromPrediction(options: {
  prediction: DashboardPrediction;
  hasPublishedPrediction: boolean;
  streakFacts?: StreakFact[];
  t?: (source: string) => string;
}): SeriMatchReport {
  const { prediction, hasPublishedPrediction } = options;
  const t = options.t ?? ((s: string) => s);
  const primary = prediction.topPicks[0] ?? null;

  const formRows: SeriFormRow[] = (options.streakFacts ?? []).slice(0, 2).map((fact) => {
    const teamLabel =
      fact.teamRole === "away"
        ? prediction.awayTeam
        : fact.teamRole === "h2h"
          ? `${prediction.homeTeam} / ${prediction.awayTeam}`
          : (fact.vars.team?.trim() || prediction.homeTeam);
    return {
      teamLabel,
      teamRole: fact.teamRole,
      text: formatStreakFact(fact, t),
    };
  });

  const streakSummaries = formRows.map((row) => row.text);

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
    formRows,
    warnings: prediction.warnings,
  });
}
