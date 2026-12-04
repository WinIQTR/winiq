/**
 * Incremental “only missing fixtures” import discipline (FPP / Free 100/day).
 * Neon-first: never refetch fixtures that already have both team statistic rows.
 * Does not call API-Football until a missing finished match is selected.
 */

import { MatchStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import {
  importMatchTeamStatistics,
  type ImportMatchTeamStatisticsOptions,
  type ImportMatchTeamStatisticsResult,
} from "./import-match-team-statistics";

export type MissingMatchTeamStatsRow = {
  matchId: number;
  apiId: number;
  kickoffAt: Date;
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
};

/**
 * List finished matches that still lack complete MatchTeamStatistic rows.
 * Read-only Neon — zero API calls.
 */
export async function listMatchesMissingTeamStatistics(options: {
  leagueApiId: number;
  seasonYear: number;
  from?: Date;
  to?: Date;
  limit?: number;
}): Promise<{
  seasonId: number;
  missing: MissingMatchTeamStatsRow[];
  alreadyComplete: number;
}> {
  const season = await prisma.season.findFirst({
    where: {
      year: options.seasonYear,
      league: { apiId: options.leagueApiId },
    },
    select: { id: true },
  });

  if (!season) {
    throw new Error(
      `${options.leagueApiId} lig / ${options.seasonYear} sezonu bulunamadı.`,
    );
  }

  const matches = await prisma.match.findMany({
    where: {
      seasonId: season.id,
      status: MatchStatus.FINISHED,
      ...(options.from || options.to
        ? {
            kickoffAt: {
              ...(options.from ? { gte: options.from } : {}),
              ...(options.to ? { lte: options.to } : {}),
            },
          }
        : {}),
    },
    select: {
      id: true,
      apiId: true,
      kickoffAt: true,
      homeTeamId: true,
      awayTeamId: true,
      homeTeam: { select: { name: true } },
      awayTeam: { select: { name: true } },
      teamStatistics: {
        select: { teamId: true },
      },
    },
    orderBy: { kickoffAt: "asc" },
  });

  const missing: MissingMatchTeamStatsRow[] = [];
  let alreadyComplete = 0;

  for (const match of matches) {
    const teamIds = new Set(match.teamStatistics.map((row) => row.teamId));
    const complete =
      teamIds.has(match.homeTeamId) && teamIds.has(match.awayTeamId);
    if (complete) {
      alreadyComplete += 1;
      continue;
    }
    missing.push({
      matchId: match.id,
      apiId: match.apiId,
      kickoffAt: match.kickoffAt,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeTeamName: match.homeTeam.name,
      awayTeamName: match.awayTeam.name,
    });
  }

  const limit = options.limit;
  return {
    seasonId: season.id,
    missing: typeof limit === "number" ? missing.slice(0, limit) : missing,
    alreadyComplete,
  };
}

/**
 * Import team statistics for missing finished fixtures only.
 * Forces refreshIncomplete=false so complete Neon rows are never re-fetched.
 */
export async function importMissingMatchTeamStatistics(
  options: Omit<ImportMatchTeamStatisticsOptions, "refreshIncomplete"> & {
    /** Soft daily budget hint for callers (does not override API client limits). */
    dailyBudgetHint?: number;
  },
): Promise<
  ImportMatchTeamStatisticsResult & {
    alreadyCompleteInNeon: number;
    missingBeforeImport: number;
  }
> {
  const census = await listMatchesMissingTeamStatistics({
    leagueApiId: options.leagueApiId,
    seasonYear: options.seasonYear,
    from: options.from,
    to: options.to,
  });

  const maximumMatches =
    options.maximumMatches ??
    options.dailyBudgetHint ??
    10;

  const result = await importMatchTeamStatistics({
    ...options,
    maximumMatches,
    refreshIncomplete: false,
  });

  return {
    ...result,
    alreadyCompleteInNeon: census.alreadyComplete,
    missingBeforeImport: census.missing.length,
  };
}
