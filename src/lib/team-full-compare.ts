/**
 * Neon loader for dual-team full compare page.
 * Reuses team hub + knowledge pool — no duplicate engines.
 */

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";
import { loadTeamHub } from "@/lib/team-hub";
import { loadMatchKnowledgePoolCompare } from "@/lib/team-knowledge-pool";
import {
  buildSquadCompareAggregates,
  buildTeamFullCompare,
  TEAM_FULL_COMPARE_VERSION,
  type TeamFullCompare,
  type TeamFullCompareSideStats,
} from "@/lib/team-full-compare-shared";

export { TEAM_FULL_COMPARE_VERSION, teamComparePath } from "@/lib/team-full-compare-shared";
export type { TeamFullCompare };

export async function loadTeamFullCompare(
  matchId: number,
): Promise<TeamFullCompare | null> {
  if (!Number.isInteger(matchId) || matchId <= 0) return null;

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      homeTeamId: true,
      awayTeamId: true,
      homeTeam: { select: { id: true, name: true, logoUrl: true } },
      awayTeam: { select: { id: true, name: true, logoUrl: true } },
      season: {
        select: {
          year: true,
          league: { select: { name: true } },
        },
      },
    },
  });
  if (!match) return null;

  const [homeHub, awayHub, poolCompare] = await Promise.all([
    loadTeamHub(match.homeTeamId, { matchLimit: 12 }),
    loadTeamHub(match.awayTeamId, { matchLimit: 12 }),
    loadMatchKnowledgePoolCompare({
      matchId: match.id,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
    }),
  ]);

  const leagueName = match.season.league.name;
  const seasonYear = match.season.year ?? ACTIVE_SEASON_YEAR;

  const [homeSeasonRows, awaySeasonRows] = await Promise.all([
    prisma.playerSeasonStatistic.findMany({
      where: {
        teamId: match.homeTeamId,
        season: { year: ACTIVE_SEASON_YEAR },
        appearances: { gt: 0 },
      },
      select: {
        appearances: true,
        minutes: true,
        passes: true,
        passAccuracy: true,
        keyPasses: true,
        tackles: true,
        interceptions: true,
        clearances: true,
        duels: true,
        duelsWon: true,
        saves: true,
      },
      take: 80,
    }),
    prisma.playerSeasonStatistic.findMany({
      where: {
        teamId: match.awayTeamId,
        season: { year: ACTIVE_SEASON_YEAR },
        appearances: { gt: 0 },
      },
      select: {
        appearances: true,
        minutes: true,
        passes: true,
        passAccuracy: true,
        keyPasses: true,
        tackles: true,
        interceptions: true,
        clearances: true,
        duels: true,
        duelsWon: true,
        saves: true,
      },
      take: 80,
    }),
  ]);

  const toSideStats = (
    hub: Awaited<ReturnType<typeof loadTeamHub>>,
    side: "home" | "away",
    seasonRows: typeof homeSeasonRows,
  ): TeamFullCompareSideStats => {
    const pool = poolCompare
      ? side === "home"
        ? poolCompare.home
        : poolCompare.away
      : null;
    const perf = hub?.performance ?? null;
    const played = perf?.played ?? pool?.formL10.n ?? null;
    return {
      form: pool?.formL10 ?? null,
      stats: pool?.stats ?? null,
      performance: perf,
      winiqRating: hub?.skill?.rating ?? perf?.squadAvgRating ?? null,
      standingRank: hub?.standing?.rank ?? null,
      squad: buildSquadCompareAggregates(seasonRows, played),
    };
  };

  const homeStats = toSideStats(homeHub, "home", homeSeasonRows);
  const awayStats = toSideStats(awayHub, "away", awaySeasonRows);

  return buildTeamFullCompare({
    matchId: match.id,
    home: {
      teamId: match.homeTeam.id,
      teamName: match.homeTeam.name,
      logoUrl: match.homeTeam.logoUrl,
      leagueName,
      seasonYear,
    },
    away: {
      teamId: match.awayTeam.id,
      teamName: match.awayTeam.name,
      logoUrl: match.awayTeam.logoUrl,
      leagueName,
      seasonYear,
    },
    homeStats,
    awayStats,
  });
}
