export {
  CLASSIC_ENGINE_ID,
  CLASSIC_ENGINE_NAME,
  CLASSIC_MODEL_VERSION,
  SIGNAL_COMPARE_MIN_SAMPLES,
  SIGNAL_DEFAULT_WEIGHTS,
  SIGNAL_ENGINE_ID,
  SIGNAL_ENGINE_NAME,
  SIGNAL_H2H_MIN_SAMPLE,
  SIGNAL_LAMBDA_EDGE_SCALE,
  SIGNAL_MAX_TILT_PP,
  SIGNAL_MIN_LEAGUE_MATCHES,
  SIGNAL_MIN_VENUE_MATCHES,
  SIGNAL_MODEL_VERSION,
  SIGNAL_ODDS_MIN_BOOKS,
  type SignalWeightKey,
} from "./constants";

export {
  blendSignalScore,
  type RawSignalInput,
} from "./blend-score";

export {
  adjustLambdasForSignal,
  fairOddsFromProbability,
  poissonOuBttsFromLambdas,
  tiltClassicProbabilities,
} from "./apply-signal-tilt";

export {
  clamp,
  ratingDeltaToUnit,
  resolveSignalWeights,
  round,
  sigmoidUnit,
} from "./normalize";

export { gatherSignalInputs } from "./gather-signals";

export { generateSignalMatchPrediction } from "./generate-signal-prediction";

export { loadClassicVsSignalCompare } from "./compare-engines";

export type {
  ClassicVsSignalCompare,
  EngineCompareSide,
  SignalBlendResult,
  SignalComponent,
  SignalMarketPick,
  SignalMatchPrediction,
} from "./types";
