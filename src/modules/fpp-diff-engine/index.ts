export {
  FPP_DIFF_FEATURE_KEYS,
  FPP_LAST10_WINDOW,
  type FppDiffFeature,
  type FppDiffFeatureKey,
  type TeamLast10Averages,
} from "./types";

export { calculateTeamLast10Averages } from "./calculate-last10-averages";
export {
  averageSamples,
  buildFppDiffFeatures,
} from "./build-diff-features";
export { generateMatchFppDiffFeatures } from "./generate-fpp-diff-features";
export { registerFppDiffFeatures } from "./feature-definitions";
