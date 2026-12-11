/**
 * Neon loader for dual-team full compare page.
 * Reuses team hub + knowledge pool — no duplicate engines.
 */

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import {
  buildCompareIdealXiBundle,
  type CompareIdealXiBundle,
} from "@/lib/compare-ideal-xi-shared";
import { prisma } from "@/lib/prisma";
import { loadTeamHub } from "@/lib/team-hub";
import {
  buildXiFromLineupPlayers,
  type TeamHubXiBundle,
} from "@/lib/team-hub-shared";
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

const FORM_RATINGS_PER_PLAYER = 10;

/**
 * Newest-first rating series per player from PlayerMatchPerformance.
 * Honest empty map when Neon has no rated rows.
 */
async function loadFormRatingsByPlayerId(
  playerIds: number[],
  beforeDate: Date,
): Promise<Map<number, number[]>> {
  const out = new Map<number, number[]>();
  if (!playerIds.length) return out;

  const rows = await prisma.playerMatchPerformance.findMany({
    where: {
      playerId: { in: playerIds },
      rating: { not: null },
      match: { kickoffAt: { lt: beforeDate } },
    },
    select: {
      playerId: true,
      rating: true,
      match: { select: { kickoffAt: true } },
    },
    orderBy: { match: { kickoffAt: "desc" } },
    take: playerIds.length * FORM_RATINGS_PER_PLAYER,
  });

  for (const row of rows) {
    if (row.rating == null || !Number.isFinite(row.rating)) continue;
    const list = out.get(row.playerId) ?? [];
    if (list.length >= FORM_RATINGS_PER_PLAYER) continue;
    list.push(row.rating);
    out.set(row.playerId, list);
  }
  return out;
}

function xiPlayerIds(xi: TeamHubXiBundle | null): number[] {
  if (!xi) return [];
  return [
    ...xi.starters.map((s) => s.playerId),
    ...xi.bench.map((s) => s.playerId),
  ];
}

function preferGridSlot(
  formationPosition: string | null | undefined,
  detailedPosition: string | null | undefined,
): string | null {
  const grid = formationPosition?.trim() ?? "";
  if (/^\d+\s*:\s*\d+$/.test(grid)) return grid.replace(/\s+/g, "");
  return detailedPosition ?? formationPosition ?? null;
}

/**
 * Prefer this match's stored lineup (confirmed/predicted) when ≥8 starters;
 * else fall back to team-hub Ideal XI (recent lineup or season 1-4-3-3).
 */
async function resolveSideXi(options: {
  matchId: number;
  teamId: number;
  fallback: TeamHubXiBundle | null;
}): Promise<TeamHubXiBundle | null> {
  const lineup = await prisma.lineup.findFirst({
    where: { matchId: options.matchId, teamId: options.teamId },
    include: {
      match: { select: { id: true, kickoffAt: true } },
      players: {
        include: {
          player: {
            select: {
              id: true,
              name: true,
              photoUrl: true,
              position: true,
              detailedPosition: true,
              shirtNumber: true,
              injuries: {
                where: { actualReturnDate: null },
                take: 1,
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });
  if (!lineup) return options.fallback;

  const playerIds = lineup.players.map((p) => p.playerId);
  const seasonRows =
    playerIds.length === 0
      ? []
      : await prisma.playerSeasonStatistic.findMany({
          where: {
            teamId: options.teamId,
            playerId: { in: playerIds },
            season: { year: ACTIVE_SEASON_YEAR },
          },
          select: {
            playerId: true,
            averageRating: true,
            starts: true,
            minutes: true,
            goals: true,
            assists: true,
          },
        });
  const seasonByPlayer = new Map(seasonRows.map((r) => [r.playerId, r]));

  const built = buildXiFromLineupPlayers(
    lineup.players.map((lp) => {
      const season = seasonByPlayer.get(lp.playerId);
      return {
        playerId: lp.playerId,
        name: lp.player.name,
        photoUrl: lp.player.photoUrl,
        position: lp.position ?? lp.player.position,
        detailedPosition: preferGridSlot(
          lp.formationPosition,
          lp.player.detailedPosition,
        ),
        shirtNumber: lp.shirtNumber ?? lp.player.shirtNumber,
        starter: lp.starter,
        captain: lp.captain,
        averageRating: season?.averageRating ?? null,
        starts: season?.starts ?? 0,
        minutes: season?.minutes ?? 0,
        goals: season?.goals ?? 0,
        assists: season?.assists ?? 0,
        injured: (lp.player.injuries?.length ?? 0) > 0,
      };
    }),
    {
      formation: lineup.formation,
      matchId: lineup.match.id,
      kickoffAt: lineup.match.kickoffAt.toISOString(),
    },
  );

  return built ?? options.fallback;
}

async function loadIdealXiBundle(options: {
  matchId: number;
  kickoffAt: Date;
  home: {
    teamId: number;
    teamName: string;
    logoUrl: string | null;
    xi: TeamHubXiBundle | null;
  };
  away: {
    teamId: number;
    teamName: string;
    logoUrl: string | null;
    xi: TeamHubXiBundle | null;
  };
}): Promise<CompareIdealXiBundle> {
  const [homeXi, awayXi] = await Promise.all([
    resolveSideXi({
      matchId: options.matchId,
      teamId: options.home.teamId,
      fallback: options.home.xi,
    }),
    resolveSideXi({
      matchId: options.matchId,
      teamId: options.away.teamId,
      fallback: options.away.xi,
    }),
  ]);

  const ids = [
    ...new Set([...xiPlayerIds(homeXi), ...xiPlayerIds(awayXi)]),
  ];
  const ratingsByPlayerId = await loadFormRatingsByPlayerId(
    ids,
    options.kickoffAt,
  );

  return buildCompareIdealXiBundle({
    home: {
      teamId: options.home.teamId,
      teamName: options.home.teamName,
      logoUrl: options.home.logoUrl,
      xi: homeXi,
      ratingsByPlayerId,
    },
    away: {
      teamId: options.away.teamId,
      teamName: options.away.teamName,
      logoUrl: options.away.logoUrl,
      xi: awayXi,
      ratingsByPlayerId,
    },
  });
}

export async function loadTeamFullCompare(
  matchId: number,
): Promise<TeamFullCompare | null> {
  if (!Number.isInteger(matchId) || matchId <= 0) return null;

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      kickoffAt: true,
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
    // Slimmer hub for compare SSR; unstable_cache shares warm hubs across navigations.
    loadTeamHub(match.homeTeamId, { matchLimit: 8 }),
    loadTeamHub(match.awayTeamId, { matchLimit: 8 }),
    loadMatchKnowledgePoolCompare({
      matchId: match.id,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
    }),
  ]);

  const leagueName = match.season.league.name;
  const seasonYear = match.season.year ?? ACTIVE_SEASON_YEAR;

  const [homeSeasonRows, awaySeasonRows, idealXi] = await Promise.all([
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
    loadIdealXiBundle({
      matchId: match.id,
      kickoffAt: match.kickoffAt,
      home: {
        teamId: match.homeTeam.id,
        teamName: match.homeTeam.name,
        logoUrl: match.homeTeam.logoUrl,
        xi: homeHub?.xi ?? null,
      },
      away: {
        teamId: match.awayTeam.id,
        teamName: match.awayTeam.name,
        logoUrl: match.awayTeam.logoUrl,
        xi: awayHub?.xi ?? null,
      },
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
    idealXi,
  });
}
