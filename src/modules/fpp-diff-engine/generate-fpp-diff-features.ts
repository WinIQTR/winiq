import { buildFppDiffFeatures } from "./build-diff-features";
import { calculateTeamLast10Averages } from "./calculate-last10-averages";
import type { FppDiffFeature } from "./types";

export async function generateMatchFppDiffFeatures(options: {
  homeTeamId: number;
  awayTeamId: number;
  beforeDate: Date;
}): Promise<{
  home: FppDiffFeature[];
  away: FppDiffFeature[];
}> {
  const [homeAvg, awayAvg] = await Promise.all([
    calculateTeamLast10Averages({
      teamId: options.homeTeamId,
      beforeDate: options.beforeDate,
    }),
    calculateTeamLast10Averages({
      teamId: options.awayTeamId,
      beforeDate: options.beforeDate,
    }),
  ]);

  return {
    home: buildFppDiffFeatures(homeAvg, awayAvg),
    away: buildFppDiffFeatures(awayAvg, homeAvg),
  };
}
