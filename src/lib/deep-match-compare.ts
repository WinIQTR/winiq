/**
 * Neon-only deep match compare loader + prediction list enricher.
 */

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import {
  buildDeepMatchCompare,
  toDeepCompareListBadge,
  type DeepCompareListBadge,
  type DeepComparePlayerInput,
  type DeepCompareSideInput,
  type DeepMatchCompare,
} from "@/lib/deep-match-compare-shared";
import { prisma } from "@/lib/prisma";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import {
  buildXiFromLineupPlayers,
  deriveTeamSkill,
  pickIdealXiFromSeason,
  type IdealXiCandidate,
  type TeamHubXiBundle,
} from "@/lib/team-hub-shared";

export type { DeepMatchCompare, DeepCompareListBadge };

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

async function loadSide(
  teamId: number,
  teamName: string,
  logoUrl: string | null,
): Promise<DeepCompareSideInput> {
  const [seasonStats, seasonApi, matchStats, recentLineups, standing] =
    await Promise.all([
      prisma.playerSeasonStatistic.findMany({
        where: {
          teamId,
          season: { year: ACTIVE_SEASON_YEAR },
          appearances: { gt: 0 },
        },
        orderBy: [
          { appearances: "desc" },
          { averageRating: "desc" },
          { minutes: "desc" },
        ],
        take: 80,
        include: {
          player: {
            select: {
              id: true,
              name: true,
              photoUrl: true,
              position: true,
              detailedPosition: true,
              shirtNumber: true,
              heightCm: true,
              weightKg: true,
              injuries: {
                where: { actualReturnDate: null },
                take: 1,
                select: { id: true },
              },
            },
          },
        },
      }),
      prisma.teamSeasonApiStatistic.findFirst({
        where: { teamId, season: { year: ACTIVE_SEASON_YEAR } },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.matchTeamStatistic.findMany({
        where: {
          teamId,
          match: {
            status: "FINISHED",
            season: { year: ACTIVE_SEASON_YEAR },
          },
        },
        orderBy: { match: { kickoffAt: "desc" } },
        take: 20,
        select: {
          possession: true,
          shots: true,
          expectedGoals: true,
        },
      }),
      prisma.lineup.findMany({
        where: { teamId },
        orderBy: [{ isConfirmed: "desc" }, { match: { kickoffAt: "desc" } }],
        take: 4,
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
      }),
      prisma.leagueStanding.findFirst({
        where: { teamId, season: { year: ACTIVE_SEASON_YEAR } },
        orderBy: [{ seasonId: "desc" }, { rank: "asc" }],
      }),
    ]);

  const players: DeepComparePlayerInput[] = seasonStats.map((row) => ({
    playerId: row.playerId,
    name: row.player.name,
    photoUrl: row.player.photoUrl,
    position: row.player.position,
    detailedPosition: row.player.detailedPosition,
    shirtNumber: row.player.shirtNumber,
    starts: row.starts,
    minutes: row.minutes,
    averageRating: row.averageRating,
    goals: row.goals,
    assists: row.assists,
    injured: row.player.injuries.length > 0,
    appearances: row.appearances,
    shots: row.shots,
    shotsOnTarget: row.shotsOnTarget,
    passes: row.passes,
    passAccuracy: row.passAccuracy,
    keyPasses: row.keyPasses,
    successfulDribbles: row.successfulDribbles,
    dribbleAttempts: row.dribbleAttempts,
    duels: row.duels,
    duelsWon: row.duelsWon,
    tackles: row.tackles,
    interceptions: row.interceptions,
    yellowCards: row.yellowCards,
    redCards: row.redCards,
    heightCm: row.player.heightCm,
    weightKg: row.player.weightKg,
  }));

  const seasonByPlayer = new Map(
    seasonStats.map((row) => [
      row.playerId,
      {
        averageRating: row.averageRating,
        starts: row.starts,
        minutes: row.minutes,
        goals: row.goals,
        assists: row.assists,
      },
    ]),
  );

  let xi: TeamHubXiBundle | null = null;
  for (const lineup of recentLineups) {
    const built = buildXiFromLineupPlayers(
      lineup.players.map((lp) => {
        const season = seasonByPlayer.get(lp.playerId);
        return {
          playerId: lp.playerId,
          name: lp.player.name,
          photoUrl: lp.player.photoUrl,
          position: lp.position ?? lp.player.position,
          detailedPosition:
            lp.player.detailedPosition ?? lp.formationPosition ?? null,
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
    if (built) {
      xi = built;
      break;
    }
  }

  if (!xi) {
    const candidates: IdealXiCandidate[] = players.map((p) => ({
      playerId: p.playerId,
      name: p.name,
      photoUrl: p.photoUrl,
      position: p.position,
      detailedPosition: p.detailedPosition,
      shirtNumber: p.shirtNumber,
      starts: p.starts,
      minutes: p.minutes,
      averageRating: p.averageRating,
      goals: p.goals,
      assists: p.assists,
      injured: p.injured,
    }));
    if (candidates.length >= 8) {
      xi = pickIdealXiFromSeason(candidates);
    }
  }

  const ratings = players
    .filter((p) => p.minutes >= 450 && p.averageRating != null)
    .map((p) => p.averageRating as number);
  const skill = deriveTeamSkill(ratings, "Season regulars");

  return {
    teamId,
    teamName,
    logoUrl,
    players,
    xi,
    avgPossession: mean(
      matchStats
        .map((r) => r.possession)
        .filter((v): v is number => v != null && Number.isFinite(v)),
    ),
    avgShots: mean(
      matchStats
        .map((r) => r.shots)
        .filter((v): v is number => v != null && Number.isFinite(v)),
    ),
    avgXg: mean(
      matchStats
        .map((r) => r.expectedGoals)
        .filter((v): v is number => v != null && Number.isFinite(v)),
    ),
    goalsFor: seasonApi?.goalsFor ?? standing?.goalsFor ?? null,
    goalsAgainst: seasonApi?.goalsAgainst ?? standing?.goalsAgainst ?? null,
    played: seasonApi?.played ?? standing?.played ?? null,
    cleanSheet: seasonApi?.cleanSheet ?? null,
    failedToScore: seasonApi?.failedToScore ?? null,
    squadRating: skill?.rating ?? null,
  };
}

export async function loadDeepMatchCompare(options: {
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
  homeLogoUrl?: string | null;
  awayLogoUrl?: string | null;
}): Promise<DeepMatchCompare> {
  const [home, away] = await Promise.all([
    loadSide(
      options.homeTeamId,
      options.homeTeamName,
      options.homeLogoUrl ?? null,
    ),
    loadSide(
      options.awayTeamId,
      options.awayTeamName,
      options.awayLogoUrl ?? null,
    ),
  ]);
  return buildDeepMatchCompare(home, away);
}

/**
 * Enrich upcoming predictions with deep-compare badges when BOTH sides
 * have Neon season values. Batches by unique team ids — Neon-first.
 */
export async function enrichPredictionsWithDeepCompare<
  T extends DashboardPrediction,
>(predictions: T[], options: { limit?: number } = {}): Promise<T[]> {
  const limit = options.limit ?? 80;
  const eligible = predictions
    .filter(
      (p) =>
        Number.isInteger(p.homeTeamId) &&
        Number.isInteger(p.awayTeamId) &&
        (p.homeTeamId as number) > 0 &&
        (p.awayTeamId as number) > 0,
    )
    .slice(0, limit);

  if (!eligible.length) return predictions;

  const teamIds = [
    ...new Set(
      eligible.flatMap((p) => [p.homeTeamId as number, p.awayTeamId as number]),
    ),
  ];

  const seasonStats = await prisma.playerSeasonStatistic.findMany({
    where: {
      teamId: { in: teamIds },
      season: { year: ACTIVE_SEASON_YEAR },
      appearances: { gt: 0 },
    },
    select: {
      teamId: true,
      playerId: true,
      appearances: true,
      starts: true,
      minutes: true,
      goals: true,
      assists: true,
      averageRating: true,
      shots: true,
      shotsOnTarget: true,
      passes: true,
      passAccuracy: true,
      keyPasses: true,
      successfulDribbles: true,
      dribbleAttempts: true,
      duels: true,
      duelsWon: true,
      tackles: true,
      interceptions: true,
      yellowCards: true,
      redCards: true,
      player: {
        select: {
          id: true,
          name: true,
          photoUrl: true,
          position: true,
          detailedPosition: true,
          shirtNumber: true,
          heightCm: true,
          weightKg: true,
          injuries: {
            where: { actualReturnDate: null },
            take: 1,
            select: { id: true },
          },
        },
      },
    },
  });

  const [seasonApis, standings, matchStats] = await Promise.all([
    prisma.teamSeasonApiStatistic.findMany({
      where: {
        teamId: { in: teamIds },
        season: { year: ACTIVE_SEASON_YEAR },
      },
      select: {
        teamId: true,
        goalsFor: true,
        goalsAgainst: true,
        played: true,
        cleanSheet: true,
        failedToScore: true,
      },
    }),
    prisma.leagueStanding.findMany({
      where: {
        teamId: { in: teamIds },
        season: { year: ACTIVE_SEASON_YEAR },
      },
      select: {
        teamId: true,
        goalsFor: true,
        goalsAgainst: true,
        played: true,
      },
    }),
    prisma.matchTeamStatistic.findMany({
      where: {
        teamId: { in: teamIds },
        match: {
          status: "FINISHED",
          season: { year: ACTIVE_SEASON_YEAR },
        },
      },
      orderBy: { match: { kickoffAt: "desc" } },
      take: teamIds.length * 20,
      select: {
        teamId: true,
        possession: true,
        shots: true,
        expectedGoals: true,
      },
    }),
  ]);

  const playersByTeam = new Map<number, DeepComparePlayerInput[]>();
  for (const row of seasonStats) {
    const list = playersByTeam.get(row.teamId) ?? [];
    list.push({
      playerId: row.playerId,
      name: row.player.name,
      photoUrl: row.player.photoUrl,
      position: row.player.position,
      detailedPosition: row.player.detailedPosition,
      shirtNumber: row.player.shirtNumber,
      starts: row.starts,
      minutes: row.minutes,
      averageRating: row.averageRating,
      goals: row.goals,
      assists: row.assists,
      injured: row.player.injuries.length > 0,
      appearances: row.appearances,
      shots: row.shots,
      shotsOnTarget: row.shotsOnTarget,
      passes: row.passes,
      passAccuracy: row.passAccuracy,
      keyPasses: row.keyPasses,
      successfulDribbles: row.successfulDribbles,
      dribbleAttempts: row.dribbleAttempts,
      duels: row.duels,
      duelsWon: row.duelsWon,
      tackles: row.tackles,
      interceptions: row.interceptions,
      yellowCards: row.yellowCards,
      redCards: row.redCards,
      heightCm: row.player.heightCm,
      weightKg: row.player.weightKg,
    });
    playersByTeam.set(row.teamId, list);
  }

  const apiByTeam = new Map(seasonApis.map((r) => [r.teamId, r]));
  const standingByTeam = new Map(standings.map((r) => [r.teamId, r]));
  const statsAcc = new Map<
    number,
    { poss: number[]; shots: number[]; xg: number[] }
  >();
  for (const row of matchStats) {
    const acc = statsAcc.get(row.teamId) ?? { poss: [], shots: [], xg: [] };
    if (row.possession != null) acc.poss.push(row.possession);
    if (row.shots != null) acc.shots.push(row.shots);
    if (row.expectedGoals != null) acc.xg.push(row.expectedGoals);
    statsAcc.set(row.teamId, acc);
  }

  const sideCache = new Map<number, DeepCompareSideInput>();
  const sideFor = (
    teamId: number,
    teamName: string,
    logoUrl: string | null,
  ): DeepCompareSideInput => {
    const cached = sideCache.get(teamId);
    if (cached) return { ...cached, teamName, logoUrl };
    const players = playersByTeam.get(teamId) ?? [];
    const api = apiByTeam.get(teamId);
    const standing = standingByTeam.get(teamId);
    const acc = statsAcc.get(teamId);
    const ratings = players
      .filter((p) => p.minutes >= 450 && p.averageRating != null)
      .map((p) => p.averageRating as number);
    const skill = deriveTeamSkill(ratings, "Season regulars");
    const side: DeepCompareSideInput = {
      teamId,
      teamName,
      logoUrl,
      players,
      xi: null,
      avgPossession: mean(acc?.poss ?? []),
      avgShots: mean(acc?.shots ?? []),
      avgXg: mean(acc?.xg ?? []),
      goalsFor: api?.goalsFor ?? standing?.goalsFor ?? null,
      goalsAgainst: api?.goalsAgainst ?? standing?.goalsAgainst ?? null,
      played: api?.played ?? standing?.played ?? null,
      cleanSheet: api?.cleanSheet ?? null,
      failedToScore: api?.failedToScore ?? null,
      squadRating: skill?.rating ?? null,
    };
    sideCache.set(teamId, side);
    return side;
  };

  const badgeByMatch = new Map<number, DeepCompareListBadge>();
  for (const p of eligible) {
    const homeId = p.homeTeamId as number;
    const awayId = p.awayTeamId as number;
    const compare = buildDeepMatchCompare(
      sideFor(homeId, p.homeTeam, p.homeTeamLogo),
      sideFor(awayId, p.awayTeam, p.awayTeamLogo),
    );
    const badge = toDeepCompareListBadge(compare);
    if (badge) badgeByMatch.set(p.matchId, badge);
  }

  return predictions.map((p) => {
    const badge = badgeByMatch.get(p.matchId);
    if (!badge) return p;
    const reasons = [
      ...badge.reasons,
      ...(p.topPicks[0]?.reasons ?? []),
    ].slice(0, 6);
    const topPicks = p.topPicks.length
      ? p.topPicks.map((pick, index) =>
          index === 0 ? { ...pick, reasons } : pick,
        )
      : p.topPicks;
    return {
      ...p,
      deepCompare: badge,
      topPicks,
    };
  });
}
