/**
 * WinIQ engine identity — Classic stays publish/default;
 * Signal is the parallel modular blend challenger.
 */

export const CLASSIC_ENGINE_ID = "classic" as const;
export const CLASSIC_ENGINE_NAME = "WinIQ Classic" as const;
/** Align with production blend label in generate-match-prediction.ts */
export const CLASSIC_MODEL_VERSION = "v1.1-20-80-dc-temp" as const;

export const SIGNAL_ENGINE_ID = "signal" as const;
export const SIGNAL_ENGINE_NAME = "WinIQ Signal" as const;
export const SIGNAL_MODEL_VERSION = "v0.1-signal-blend-pool" as const;

/** DRAFT modular blend defaults (sum of positive weights = 1.0; uncertainty is subtracted). */
export const SIGNAL_DEFAULT_WEIGHTS = {
  form: 0.2,
  strength: 0.15,
  xgShot: 0.14,
  squadXi: 0.1,
  injury: 0.05,
  oddsEdge: 0.18,
  h2h: 0.05,
  /** Neon team knowledge pool (form/stats/H2H scenario compare). */
  knowledgePool: 0.13,
  uncertainty: 0.05,
} as const;

export type SignalWeightKey = keyof typeof SIGNAL_DEFAULT_WEIGHTS;

export const SIGNAL_MIN_LEAGUE_MATCHES = 20;
export const SIGNAL_MIN_VENUE_MATCHES = 3;
export const SIGNAL_H2H_MIN_SAMPLE = 6;
export const SIGNAL_ODDS_MIN_BOOKS = 3;
export const SIGNAL_COMPARE_MIN_SAMPLES = 20;

/** Max absolute percentage-point tilt applied to Classic 1X2. */
export const SIGNAL_MAX_TILT_PP = 8;
/** λ multiplier amplitude from Signal edge (−1…1). */
export const SIGNAL_LAMBDA_EDGE_SCALE = 0.12;
