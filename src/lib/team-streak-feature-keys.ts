/**
 * Versioned streak feature keys for future EXPERIMENTAL ModelFeatureWeight A/B.
 * Not attached to the locked production model — display + offline soft prior only.
 */
export const TEAM_STREAK_FEATURE_KEYS = [
  "streak_home_win_run",
  "streak_away_win_run",
  "streak_home_unbeaten_run",
  "streak_away_unbeaten_run",
  "streak_home_scoring_run",
  "streak_away_scoring_run",
  "streak_home_clean_sheet_run",
  "streak_away_clean_sheet_run",
  "streak_home_venue_win_rate_5",
  "streak_away_venue_win_rate_5",
  "streak_sample_reliability",
] as const;

export type TeamStreakFeatureKey = (typeof TEAM_STREAK_FEATURE_KEYS)[number];
