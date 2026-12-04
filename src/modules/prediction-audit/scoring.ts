import type { OneXTwoResult } from "@/modules/prediction-audit/types";

export function multiClassBrier(
  pHome: number,
  pDraw: number,
  pAway: number,
  result: OneXTwoResult,
): number {
  const yHome = result === "1" ? 1 : 0;
  const yDraw = result === "X" ? 1 : 0;
  const yAway = result === "2" ? 1 : 0;
  return (
    (yHome - pHome) ** 2 + (yDraw - pDraw) ** 2 + (yAway - pAway) ** 2
  );
}

/**
 * Ranked Probability Score for ordered outcomes (1X2).
 * Matches penaltyblog `rps` / decision-engine bootstrap (lower is better).
 */
export function rankedProbabilityScore(
  probs: readonly number[],
  outcomeIndex: number,
): number {
  if (probs.length < 2) return 0;
  if (
    !Number.isInteger(outcomeIndex) ||
    outcomeIndex < 0 ||
    outcomeIndex >= probs.length
  ) {
    throw new Error("Invalid RPS outcome index.");
  }

  let score = 0;
  let cumP = 0;
  let cumY = 0;
  for (let i = 0; i < probs.length; i += 1) {
    cumP += probs[i] ?? 0;
    cumY += i === outcomeIndex ? 1 : 0;
    score += (cumP - cumY) ** 2;
  }
  return score / (probs.length - 1);
}

export function oneXTwoOutcomeIndex(result: OneXTwoResult): number {
  if (result === "1") return 0;
  if (result === "X") return 1;
  return 2;
}

export function rankedProbabilityScore1X2(
  pHome: number,
  pDraw: number,
  pAway: number,
  result: OneXTwoResult,
): number {
  return rankedProbabilityScore(
    [pHome, pDraw, pAway],
    oneXTwoOutcomeIndex(result),
  );
}

export function averageRankedProbabilityScore(
  rows: readonly {
    probs: readonly number[];
    outcomeIndex: number;
  }[],
): number | null {
  if (rows.length === 0) return null;
  let total = 0;
  for (const row of rows) {
    total += rankedProbabilityScore(row.probs, row.outcomeIndex);
  }
  return total / rows.length;
}

export function pickProbability(
  pick: OneXTwoResult,
  pHome: number,
  pDraw: number,
  pAway: number,
): number {
  if (pick === "1") return pHome;
  if (pick === "X") return pDraw;
  return pAway;
}

export function resultFromScores(
  homeScore: number,
  awayScore: number,
): OneXTwoResult {
  if (homeScore > awayScore) return "1";
  if (homeScore < awayScore) return "2";
  return "X";
}
