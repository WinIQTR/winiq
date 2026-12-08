import { prisma } from "@/lib/prisma";
import { calculateGoalProbabilities } from "@/modules/goal-probability-engine";
import {
  generateMatchPrediction,
  type MatchPredictionResult,
} from "@/modules/prediction-engine";
import type { MatchOutcome } from "@/modules/probability-engine";
import { calculateMatchRating } from "@/modules/rating-engine";

import {
  adjustLambdasForSignal,
  fairOddsFromProbability,
  poissonOuBttsFromLambdas,
  tiltClassicProbabilities,
} from "./apply-signal-tilt";
import { blendSignalScore } from "./blend-score";
import {
  CLASSIC_MODEL_VERSION,
  SIGNAL_ENGINE_ID,
  SIGNAL_ENGINE_NAME,
  SIGNAL_MIN_LEAGUE_MATCHES,
  SIGNAL_MIN_VENUE_MATCHES,
  SIGNAL_MODEL_VERSION,
} from "./constants";
import { gatherSignalInputs } from "./gather-signals";
import { round } from "./normalize";
import type { SignalMatchPrediction, SignalMarketPick } from "./types";

function topOutcome(
  probabilities: { home: number; draw: number; away: number },
): { outcome: MatchOutcome; probability: number } {
  const candidates: Array<{ outcome: MatchOutcome; probability: number }> = [
    { outcome: "HOME", probability: probabilities.home },
    { outcome: "DRAW", probability: probabilities.draw },
    { outcome: "AWAY", probability: probabilities.away },
  ];
  candidates.sort((a, b) => b.probability - a.probability);
  return candidates[0]!;
}

function pick(
  key: string,
  category: string,
  market: string,
  selection: string,
  probability: number,
): SignalMarketPick {
  return {
    key,
    category,
    market,
    selection,
    probability: round(probability, 2),
    fairOdds: fairOddsFromProbability(probability),
  };
}

/**
 * WinIQ Signal — parallel challenger.
 *
 * Architecture (documented choice):
 * Soft-tilt Classic final 1X2 with the modular Signal score (max ±8pp),
 * and derive O/U 2.5 + BTTS from the same Poisson family after adjusting
 * Classic λ by the Signal edge (±12%). Classic publish path is untouched.
 */
export async function generateSignalMatchPrediction(options: {
  matchId: number;
  classic?: MatchPredictionResult;
}): Promise<SignalMatchPrediction> {
  const { matchId } = options;
  if (!Number.isInteger(matchId) || matchId <= 0) {
    throw new Error("matchId pozitif bir tam sayı olmalıdır.");
  }

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      kickoffAt: true,
      homeTeamId: true,
      awayTeamId: true,
    },
  });
  if (!match) {
    throw new Error(`Maç bulunamadı: ${matchId}`);
  }

  const classic =
    options.classic ?? (await generateMatchPrediction({ matchId }));

  const [rating, goalModel] = await Promise.all([
    calculateMatchRating(matchId),
    calculateGoalProbabilities(matchId),
  ]);

  const inputs = await gatherSignalInputs({
    matchId,
    classic,
    rating,
    goalModel,
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    kickoffAt: match.kickoffAt,
  });

  const blend = blendSignalScore({
    inputs,
    leagueMatches: goalModel.dataQuality.leagueMatches,
    homeVenueMatches: goalModel.dataQuality.homeVenueMatches,
    awayVenueMatches: goalModel.dataQuality.awayVenueMatches,
    minLeagueMatches: SIGNAL_MIN_LEAGUE_MATCHES,
    minVenueMatches: SIGNAL_MIN_VENUE_MATCHES,
  });

  const finalProbabilities = tiltClassicProbabilities(
    classic.finalProbabilities,
    blend.edge,
  );
  const prediction = topOutcome(finalProbabilities);

  // DRAW remains audit-only for Signal publish (same policy spirit as Classic).
  const publishOutcome =
    prediction.outcome === "DRAW"
      ? topOutcome({
          home: finalProbabilities.home,
          draw: 0,
          away: finalProbabilities.away,
        })
      : prediction;

  const lambdas = adjustLambdasForSignal({
    classicHome: goalModel.expectedGoals.home,
    classicAway: goalModel.expectedGoals.away,
    edge: blend.edge,
  });
  const ouBtts = poissonOuBttsFromLambdas(lambdas.home, lambdas.away);

  const warnings = [
    ...blend.warnings,
    "Architecture: classic-soft-tilt+lambda-adjust (Signal does not replace Classic publish).",
    "Physical height/weight excluded from Signal score.",
    "DRAW is audit-only for Signal publish picks.",
    ...classic.warnings.filter((w) => w.includes("ML") || w.includes("Thin-league")),
  ];

  return {
    matchId,
    engineId: SIGNAL_ENGINE_ID,
    engineName: SIGNAL_ENGINE_NAME,
    modelVersion: SIGNAL_MODEL_VERSION,
    classicModelVersion:
      classic.model.productionModelName || CLASSIC_MODEL_VERSION,
    architecture: "classic-soft-tilt+lambda-adjust",
    blend,
    classicProbabilities: classic.finalProbabilities,
    finalProbabilities,
    predictedOutcome: publishOutcome.outcome,
    predictedProbability: publishOutcome.probability,
    expectedGoals: {
      home: lambdas.home,
      away: lambdas.away,
      classicHome: goalModel.expectedGoals.home,
      classicAway: goalModel.expectedGoals.away,
    },
    markets: {
      oneXTwo: [
        pick("match_result_home", "MATCH_RESULT", "Maç Sonucu", "HOME", finalProbabilities.home),
        pick("match_result_draw", "MATCH_RESULT", "Maç Sonucu", "DRAW", finalProbabilities.draw),
        pick("match_result_away", "MATCH_RESULT", "Maç Sonucu", "AWAY", finalProbabilities.away),
      ],
      overUnder25: [
        pick(
          "total_goals_over_2.5",
          "TOTAL_GOALS",
          "Toplam Gol 2.5",
          "OVER",
          ouBtts.over25,
        ),
        pick(
          "total_goals_under_2.5",
          "TOTAL_GOALS",
          "Toplam Gol 2.5",
          "UNDER",
          ouBtts.under25,
        ),
      ],
      btts: [
        pick("btts_yes", "BTTS", "Karşılıklı Gol", "YES", ouBtts.bttsYes),
        pick("btts_no", "BTTS", "Karşılıklı Gol", "NO", ouBtts.bttsNo),
      ],
    },
    drawAuditOnly: true,
    warnings: [...new Set(warnings)],
  };
}
