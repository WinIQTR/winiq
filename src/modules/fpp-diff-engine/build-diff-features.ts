import type { FppDiffFeature, TeamLast10Averages } from "./types";

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function diff(
  own: number | null,
  opp: number | null,
): number | null {
  if (own == null || opp == null) return null;
  return round(own - opp);
}

/**
 * FPP-style opponent-relative diffs for one side of the fixture:
 * own last-10 average − opponent last-10 average.
 */
export function buildFppDiffFeatures(
  own: TeamLast10Averages,
  opponent: TeamLast10Averages,
): FppDiffFeature[] {
  const quality = Math.min(own.dataQualityScore, opponent.dataQualityScore);

  const rows: Array<{ key: FppDiffFeature["key"]; value: number | null }> = [
    { key: "fpp_l10_goals_diff", value: diff(own.goalsFor, opponent.goalsFor) },
    { key: "fpp_l10_shots_diff", value: diff(own.shots, opponent.shots) },
    {
      key: "fpp_l10_shots_on_target_diff",
      value: diff(own.shotsOnTarget, opponent.shotsOnTarget),
    },
    {
      key: "fpp_l10_possession_diff",
      value: diff(own.possession, opponent.possession),
    },
    { key: "fpp_l10_corners_diff", value: diff(own.corners, opponent.corners) },
    { key: "fpp_l10_fouls_diff", value: diff(own.fouls, opponent.fouls) },
  ];

  return rows.map((row) => ({
    key: row.key,
    rawValue: row.value,
    dataQualityScore: row.value == null ? 0 : quality,
  }));
}

/** Pure helper for unit tests — averages from numeric samples. */
export function averageSamples(values: number[]): number | null {
  if (!values.length) return null;
  return round(values.reduce((sum, v) => sum + v, 0) / values.length);
}
