import type { MatchOutcome, OutcomeProbabilities } from "@/modules/probability-engine";

import type { SignalWeightKey } from "./constants";

export type SignalComponent = {
  key: SignalWeightKey;
  /** Normalized 0–1 home-favoring signal when available. */
  value: number | null;
  available: boolean;
  weight: number;
  note?: string;
};

export type SignalBlendResult = {
  /** Home-favoring modular score in 0–1 (0.5 = neutral). */
  score: number;
  /** Signed edge −1…1 (positive = home). */
  edge: number;
  components: SignalComponent[];
  weights: Record<SignalWeightKey, number>;
  gates: {
    samplePass: boolean;
    leagueMatches: number;
    homeVenueMatches: number;
    awayVenueMatches: number;
    publishWatch: boolean;
  };
  pluggedSignals: string[];
  warnings: string[];
};

export type SignalMarketPick = {
  key: string;
  category: string;
  market: string;
  selection: string;
  probability: number;
  fairOdds: number | null;
};

export type SignalMatchPrediction = {
  matchId: number;
  engineId: "signal";
  engineName: "WinIQ Signal";
  modelVersion: string;
  classicModelVersion: string;
  architecture:
    "classic-soft-tilt+lambda-adjust";
  blend: SignalBlendResult;
  classicProbabilities: OutcomeProbabilities;
  finalProbabilities: OutcomeProbabilities;
  predictedOutcome: MatchOutcome;
  predictedProbability: number;
  expectedGoals: {
    home: number;
    away: number;
    classicHome: number;
    classicAway: number;
  };
  markets: {
    oneXTwo: SignalMarketPick[];
    overUnder25: SignalMarketPick[];
    btts: SignalMarketPick[];
  };
  drawAuditOnly: true;
  warnings: string[];
};

export type EngineCompareSide = {
  engineId: "classic" | "signal";
  engineName: string;
  modelVersionLabel: string;
  samples: number;
  hitRate: number | null;
  brier: number | null;
  wins: number;
  losses: number;
};

export type ClassicVsSignalCompare = {
  classic: EngineCompareSide;
  signal: EngineCompareSide;
  hitRateDeltaPp: number | null;
  brierDelta: number | null;
  insufficientSample: boolean;
  minSamplesRequired: number;
  emptyReason: string | null;
  generatedAt: string;
};
