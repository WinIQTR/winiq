/**
 * Written match-report skeleton inspired by JetQiao/football-prediction-skill
 * (direction vs value dual-track ideas). Deterministic TR lines from Neon/model
 * facts only — no LLM fluff, no fake data.
 */

export type SeriDirectionStrength =
  | "strong"
  | "moderate"
  | "slight"
  | "unavailable";

export type SeriEdgeStatus =
  | "candidate"
  | "watch"
  | "no_edge"
  | "unverified"
  | "unavailable";

export type SeriReportLineKind = "title" | "model" | "edge" | "risk" | "note";

export type SeriReportLine = {
  kind: SeriReportLineKind;
  /** Short Turkish sentence (already composed). */
  text: string;
};

export type SeriMatchReport = {
  direction: SeriDirectionStrength;
  edgeStatus: SeriEdgeStatus;
  lines: SeriReportLine[];
  /** 0 when no published model; else model confidence 0–100. */
  confidenceScore: number;
  hasPublishedPrediction: boolean;
};

export type SeriReportInput = {
  homeTeam: string;
  awayTeam: string;
  leagueName?: string | null;
  hasPublishedPrediction: boolean;
  homeProbability: number;
  drawProbability: number;
  awayProbability: number;
  predictedProbability: number;
  confidenceScore: number;
  confidenceLevel?: string | null;
  ratingEdge?: string | null;
  expectedHomeGoals?: number | null;
  expectedAwayGoals?: number | null;
  primaryMarket?: string | null;
  primarySelection?: string | null;
  primaryProbability?: number | null;
  primaryFairOdds?: number | null;
  primaryReliability?: number | null;
  /** Optional streak / form notes already computed (Seri Notlar). */
  streakSummaries?: string[];
  warnings?: string[];
};
