import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import { loadDashboardPredictionSnapshot } from "@/lib/prediction-dashboard-snapshot";
import { prisma } from "@/lib/prisma";

export type MemberMatchPredictionLoad = {
  prediction: DashboardPrediction;
  /** False when the row is DB-only (no published model snapshot). */
  hasPublishedPrediction: boolean;
};

/**
 * Member match detail loader: prefer the published dashboard snapshot,
 * otherwise build an honest identity stub from Neon so real fixtures
 * (squad signals, H2H, standings, live board) are not 404.
 *
 * Does not invent probabilities or picks.
 */
export async function loadMemberMatchPrediction(
  matchId: number,
): Promise<MemberMatchPredictionLoad | null> {
  if (!Number.isInteger(matchId) || matchId <= 0) return null;

  const predictions = await loadDashboardPredictionSnapshot(20_000);
  const fromSnapshot = predictions.find((item) => item.matchId === matchId);
  if (fromSnapshot) {
    return { prediction: fromSnapshot, hasPublishedPrediction: true };
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      kickoffAt: true,
      homeTeam: { select: { id: true, name: true, logoUrl: true } },
      awayTeam: { select: { id: true, name: true, logoUrl: true } },
      season: {
        select: {
          league: { select: { apiId: true, name: true } },
        },
      },
    },
  });
  if (!match) return null;

  const stub: DashboardPrediction = {
    matchId: match.id,
    kickoffAt: match.kickoffAt,
    dataMode: "PREVIEW",
    leagueApiId: match.season.league.apiId,
    leagueName: match.season.league.name,
    homeTeam: match.homeTeam.name,
    awayTeam: match.awayTeam.name,
    homeTeamId: match.homeTeam.id,
    awayTeamId: match.awayTeam.id,
    homeTeamLogo: match.homeTeam.logoUrl,
    awayTeamLogo: match.awayTeam.logoUrl,
    homeProbability: 0,
    drawProbability: 0,
    awayProbability: 0,
    predictedOutcome: "HOME",
    predictedProbability: 0,
    confidenceScore: 0,
    confidenceLevel: "Very Low",
    expectedHomeGoals: 0,
    expectedAwayGoals: 0,
    popularPicks: [],
    topPicks: [],
    marketCount: 0,
    homeRating: null,
    awayRating: null,
    homeAttack: null,
    awayAttack: null,
    homeDefense: null,
    awayDefense: null,
    homeForm: null,
    awayForm: null,
    homeFitness: null,
    awayFitness: null,
    ratingDifference: null,
    ratingEdge: "EVEN",
    warnings: [
      "Published model prediction is not available for this fixture yet.",
    ],
  };

  return { prediction: stub, hasPublishedPrediction: false };
}
