/**
 * Football_Prediction_Project–inspired last-10 match **diff** features.
 * Ideas only (MIT) — reimplemented against Neon MatchTeamStatistic.
 *
 * FPP seven diffs; Neon-available subset:
 *   goals · shots · shots on target · possession · corners · fouls
 * Skipped (not in MatchTeamStatistic): shots inside box · pass accuracy.
 */

export const FPP_LAST10_WINDOW = 10;

export const FPP_DIFF_FEATURE_KEYS = [
  "fpp_l10_goals_diff",
  "fpp_l10_shots_diff",
  "fpp_l10_shots_on_target_diff",
  "fpp_l10_possession_diff",
  "fpp_l10_corners_diff",
  "fpp_l10_fouls_diff",
] as const;

export type FppDiffFeatureKey = (typeof FPP_DIFF_FEATURE_KEYS)[number];

export type TeamLast10Averages = {
  teamId: number;
  matchesUsed: number;
  goalsFor: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  possession: number | null;
  corners: number | null;
  fouls: number | null;
  dataQualityScore: number;
};

export type FppDiffFeature = {
  key: FppDiffFeatureKey;
  rawValue: number | null;
  dataQualityScore: number;
};
