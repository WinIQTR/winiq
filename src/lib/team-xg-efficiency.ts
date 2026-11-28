/**
 * Goals vs expected goals over/under-performance (ideas only — reimplemented).
 */

export type TeamXgMatchSample = {
  goalsFor: number;
  expectedGoals: number | null;
};

export type TeamXgEfficiency = {
  matches: number;
  avgGoals: number;
  avgXg: number;
  /** avgGoals − avgXg (positive = overperforming chance quality). */
  goalsMinusXg: number;
};

export type Translate = (source: string) => string;

const MIN_MATCHES = 4;
/** Ignore tiny gaps that are mostly noise. */
const MIN_ABS_GAP = 0.25;

export function summarizeTeamXgEfficiency(
  samples: readonly TeamXgMatchSample[],
): TeamXgEfficiency | null {
  const usable = samples.filter(
    (row) =>
      Number.isFinite(row.goalsFor) &&
      row.expectedGoals != null &&
      Number.isFinite(row.expectedGoals) &&
      row.expectedGoals >= 0,
  );
  if (usable.length < MIN_MATCHES) return null;

  const avgGoals =
    usable.reduce((sum, row) => sum + row.goalsFor, 0) / usable.length;
  const avgXg =
    usable.reduce((sum, row) => sum + (row.expectedGoals as number), 0) /
    usable.length;
  const goalsMinusXg = avgGoals - avgXg;

  return {
    matches: usable.length,
    avgGoals: Math.round(avgGoals * 100) / 100,
    avgXg: Math.round(avgXg * 100) / 100,
    goalsMinusXg: Math.round(goalsMinusXg * 100) / 100,
  };
}

export function buildGoalsMinusXgTip(
  teamName: string,
  efficiency: TeamXgEfficiency | null | undefined,
  t: Translate,
): string | null {
  if (!efficiency || Math.abs(efficiency.goalsMinusXg) < MIN_ABS_GAP) {
    return null;
  }

  if (efficiency.goalsMinusXg >= MIN_ABS_GAP) {
    return t(
      "{team} score {gap} more goals than xG per match ({n} games).",
    )
      .replace("{team}", teamName)
      .replace("{gap}", efficiency.goalsMinusXg.toFixed(2))
      .replace("{n}", String(efficiency.matches));
  }

  return t(
    "{team} score {gap} fewer goals than xG per match ({n} games).",
  )
    .replace("{team}", teamName)
    .replace("{gap}", Math.abs(efficiency.goalsMinusXg).toFixed(2))
    .replace("{n}", String(efficiency.matches));
}
