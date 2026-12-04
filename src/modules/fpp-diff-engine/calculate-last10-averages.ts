import { MatchStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { FPP_LAST10_WINDOW, type TeamLast10Averages } from "./types";

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

function qualityFromCount(matchesUsed: number, target = FPP_LAST10_WINDOW): number {
  if (matchesUsed <= 0) return 0;
  return Math.min(100, Math.round((matchesUsed / target) * 100));
}

/**
 * Average team-perspective stats over the previous N finished matches
 * before `beforeDate` (kickoff leakage-safe: exclusive).
 * Goals come from Match scores; shot/poss/corners/fouls from MatchTeamStatistic when present.
 */
export async function calculateTeamLast10Averages(options: {
  teamId: number;
  beforeDate: Date;
  limit?: number;
}): Promise<TeamLast10Averages> {
  const limit = options.limit ?? FPP_LAST10_WINDOW;

  const matches = await prisma.match.findMany({
    where: {
      status: MatchStatus.FINISHED,
      kickoffAt: { lt: options.beforeDate },
      OR: [
        { homeTeamId: options.teamId },
        { awayTeamId: options.teamId },
      ],
      homeScore: { not: null },
      awayScore: { not: null },
    },
    select: {
      id: true,
      homeTeamId: true,
      awayTeamId: true,
      homeScore: true,
      awayScore: true,
      teamStatistics: {
        where: { teamId: options.teamId },
        select: {
          shots: true,
          shotsOnTarget: true,
          possession: true,
          corners: true,
          fouls: true,
        },
        take: 1,
      },
    },
    orderBy: { kickoffAt: "desc" },
    take: limit,
  });

  const goalsFor: number[] = [];
  const shots: number[] = [];
  const shotsOnTarget: number[] = [];
  const possession: number[] = [];
  const corners: number[] = [];
  const fouls: number[] = [];

  for (const match of matches) {
    const isHome = match.homeTeamId === options.teamId;
    const gf = isHome ? match.homeScore : match.awayScore;
    if (gf != null) goalsFor.push(gf);

    const stats = match.teamStatistics[0];
    if (!stats) continue;
    if (stats.shots != null) shots.push(stats.shots);
    if (stats.shotsOnTarget != null) shotsOnTarget.push(stats.shotsOnTarget);
    if (stats.possession != null) possession.push(stats.possession);
    if (stats.corners != null) corners.push(stats.corners);
    if (stats.fouls != null) fouls.push(stats.fouls);
  }

  return {
    teamId: options.teamId,
    matchesUsed: matches.length,
    goalsFor: average(goalsFor),
    shots: average(shots),
    shotsOnTarget: average(shotsOnTarget),
    possession: average(possession),
    corners: average(corners),
    fouls: average(fouls),
    dataQualityScore: qualityFromCount(matches.length),
  };
}
