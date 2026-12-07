/**
 * Neon-only player info hub loader.
 * No per-view API-Football calls — Free plan safe.
 */

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";
import {
  formatPlayerMarketValue,
  resolveBestPositionLabel,
  resolvePlayerFlagUrl,
} from "@/lib/player-card-meta";
import {
  buildFormSeriesFromMatches,
  buildSeasonStatsRadar,
  playerHubPath,
  type FormSeriesPoint,
  type PlayerHubRadarAxis,
} from "@/lib/player-hub-shared";
import { calculatePlayerForm } from "@/modules/player-form-engine";
import type { PlayerFormResult } from "@/modules/player-form-engine";

export { buildSeasonStatsRadar, playerHubPath };
export type { PlayerHubRadarAxis };

export type PlayerHubSeasonStat = {
  teamId: number;
  teamName: string;
  teamLogoUrl: string | null;
  leagueName: string;
  seasonYear: number;
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  expectedGoals: number | null;
  expectedAssists: number | null;
  shots: number;
  shotsOnTarget: number;
  passes: number;
  keyPasses: number;
  passAccuracy: number | null;
  successfulDribbles: number;
  dribbleAttempts: number;
  tackles: number;
  interceptions: number;
  duels: number;
  duelsWon: number;
  foulsDrawn: number;
  foulsCommitted: number;
  yellowCards: number;
  redCards: number;
  penaltiesScored: number;
  penaltiesMissed: number;
  saves: number;
  goalsConceded: number;
  averageRating: number | null;
};

export type PlayerHubMatchRow = {
  matchId: number;
  kickoffAt: string;
  opponentName: string;
  opponentLogoUrl: string | null;
  homeAway: "HOME" | "AWAY";
  starter: boolean;
  minutes: number;
  rating: number | null;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  passes: number;
  keyPasses: number;
  tackles: number;
  yellowCards: number;
  redCards: number;
  saves: number;
  homeScore: number | null;
  awayScore: number | null;
};

export type PlayerHubInjury = {
  status: string;
  injuryType: string | null;
  startDate: string | null;
  expectedReturnDate: string | null;
};

export type PlayerHubProfile = {
  id: number;
  apiId: number;
  name: string;
  firstName: string | null;
  lastName: string | null;
  photoUrl: string | null;
  nationality: string | null;
  flagUrl: string | null;
  age: number | null;
  birthDate: string | null;
  position: string;
  positionLabel: string | null;
  detailedPosition: string | null;
  shirtNumber: number | null;
  heightCm: number | null;
  weightKg: number | null;
  teamId: number | null;
  teamName: string | null;
  teamLogoUrl: string | null;
  /** Only when Neon already has a positive market value. */
  marketValueLabel: string | null;
};

export type PlayerHubData = {
  profile: PlayerHubProfile;
  injury: PlayerHubInjury | null;
  season: PlayerHubSeasonStat | null;
  form: PlayerFormResult | null;
  recentMatches: PlayerHubMatchRow[];
  radar: PlayerHubRadarAxis[];
  formSeries: FormSeriesPoint[];
};

/**
 * Load member player hub from Neon only.
 */
export async function loadPlayerHub(
  playerId: number,
  options: { matchLimit?: number; locale?: "tr" | "en" } = {},
): Promise<PlayerHubData | null> {
  const matchLimit = options.matchLimit ?? 12;
  const locale = options.locale ?? "tr";

  if (!Number.isInteger(playerId) || playerId <= 0) return null;

  const player = await prisma.player.findUnique({
    where: { id: playerId },
    include: {
      team: { select: { id: true, name: true, logoUrl: true } },
      country: { select: { name: true, code: true, flagUrl: true } },
      injuries: {
        where: { actualReturnDate: null },
        orderBy: { updatedAt: "desc" },
        take: 1,
        select: {
          status: true,
          injuryType: true,
          startDate: true,
          expectedReturnDate: true,
        },
      },
      seasonStatistics: {
        where: { season: { year: ACTIVE_SEASON_YEAR } },
        orderBy: [{ minutes: "desc" }, { appearances: "desc" }],
        take: 1,
        include: {
          team: { select: { id: true, name: true, logoUrl: true } },
          season: {
            include: { league: { select: { name: true } } },
          },
        },
      },
    },
  });

  if (!player) return null;

  const seasonRow = player.seasonStatistics[0] ?? null;
  const season: PlayerHubSeasonStat | null = seasonRow
    ? {
        teamId: seasonRow.teamId,
        teamName: seasonRow.team.name,
        teamLogoUrl: seasonRow.team.logoUrl,
        leagueName: seasonRow.season.league.name,
        seasonYear: seasonRow.season.year,
        appearances: seasonRow.appearances,
        starts: seasonRow.starts,
        minutes: seasonRow.minutes,
        goals: seasonRow.goals,
        assists: seasonRow.assists,
        expectedGoals: seasonRow.expectedGoals,
        expectedAssists: seasonRow.expectedAssists,
        shots: seasonRow.shots,
        shotsOnTarget: seasonRow.shotsOnTarget,
        passes: seasonRow.passes,
        keyPasses: seasonRow.keyPasses,
        passAccuracy: seasonRow.passAccuracy,
        successfulDribbles: seasonRow.successfulDribbles,
        dribbleAttempts: seasonRow.dribbleAttempts,
        tackles: seasonRow.tackles,
        interceptions: seasonRow.interceptions,
        duels: seasonRow.duels,
        duelsWon: seasonRow.duelsWon,
        foulsDrawn: seasonRow.foulsDrawn,
        foulsCommitted: seasonRow.foulsCommitted,
        yellowCards: seasonRow.yellowCards,
        redCards: seasonRow.redCards,
        penaltiesScored: seasonRow.penaltiesScored,
        penaltiesMissed: seasonRow.penaltiesMissed,
        saves: seasonRow.saves,
        goalsConceded: seasonRow.goalsConceded,
        averageRating: seasonRow.averageRating,
      }
    : null;

  const performances = await prisma.playerMatchPerformance.findMany({
    where: {
      playerId,
      match: { season: { year: ACTIVE_SEASON_YEAR } },
    },
    orderBy: { match: { kickoffAt: "desc" } },
    take: matchLimit,
    include: {
      match: {
        select: {
          id: true,
          kickoffAt: true,
          homeTeamId: true,
          awayTeamId: true,
          homeScore: true,
          awayScore: true,
          homeTeam: { select: { name: true, logoUrl: true } },
          awayTeam: { select: { name: true, logoUrl: true } },
        },
      },
    },
  });

  const recentMatches: PlayerHubMatchRow[] = performances.map((row) => {
    const isHome = row.match.homeTeamId === row.teamId;
    const opponent = isHome ? row.match.awayTeam : row.match.homeTeam;
    return {
      matchId: row.matchId,
      kickoffAt: row.match.kickoffAt.toISOString(),
      opponentName: opponent.name,
      opponentLogoUrl: opponent.logoUrl,
      homeAway: isHome ? "HOME" : "AWAY",
      starter: row.starter,
      minutes: row.minutes,
      rating: row.rating,
      goals: row.goals,
      assists: row.assists,
      shots: row.shots,
      shotsOnTarget: row.shotsOnTarget,
      passes: row.passes,
      keyPasses: row.keyPasses,
      tackles: row.tackles,
      yellowCards: row.yellowCards,
      redCards: row.redCards,
      saves: row.saves,
      homeScore: row.match.homeScore,
      awayScore: row.match.awayScore,
    };
  });

  let form: PlayerFormResult | null = null;
  try {
    form = await calculatePlayerForm({
      playerId,
      beforeDate: new Date(),
    });
  } catch {
    form = null;
  }

  /*
   * Prefer the same PlayerMatchPerformance rows as the recent-matches table /
   * Son 5 W-D-L so the chart never disagrees with listed apps. Fall back to the
   * form engine series when season-scoped rows lack ratings but older rated
   * rows exist.
   */
  const seasonFormSeries = buildFormSeriesFromMatches(recentMatches);
  const engineFormSeries: FormSeriesPoint[] = (form?.recentMatches ?? [])
    .filter((m) => Number.isFinite(m.rating))
    .map((m) => ({
      matchId: m.matchId,
      rating: m.rating,
      kickoffAt:
        m.kickoffAt instanceof Date ? m.kickoffAt.toISOString() : String(m.kickoffAt),
    }))
    .reverse();
  const formSeries =
    seasonFormSeries.length > 0 ? seasonFormSeries : engineFormSeries;

  const identitySource = {
    nationality: player.nationality,
    position: player.position,
    detailedPosition: player.detailedPosition,
    marketValue: player.marketValue,
    marketValueCurrency: player.marketValueCurrency,
    country: player.country,
  };

  const injuryRow = player.injuries[0] ?? null;

  return {
    profile: {
      id: player.id,
      apiId: player.apiId,
      name: player.name,
      firstName: player.firstName,
      lastName: player.lastName,
      photoUrl: player.photoUrl,
      nationality: player.nationality,
      flagUrl: resolvePlayerFlagUrl(identitySource),
      age: player.age,
      birthDate: player.birthDate?.toISOString() ?? null,
      position: player.position,
      positionLabel: resolveBestPositionLabel(identitySource, locale),
      detailedPosition: player.detailedPosition,
      shirtNumber: player.shirtNumber,
      heightCm: player.heightCm,
      weightKg: player.weightKg,
      teamId: player.teamId ?? season?.teamId ?? null,
      teamName: player.team?.name ?? season?.teamName ?? null,
      teamLogoUrl: player.team?.logoUrl ?? season?.teamLogoUrl ?? null,
      marketValueLabel: formatPlayerMarketValue(identitySource),
    },
    injury: injuryRow
      ? {
          status: injuryRow.status,
          injuryType: injuryRow.injuryType,
          startDate: injuryRow.startDate?.toISOString() ?? null,
          expectedReturnDate: injuryRow.expectedReturnDate?.toISOString() ?? null,
        }
      : null,
    season,
    form,
    recentMatches,
    radar: buildSeasonStatsRadar(season),
    formSeries,
  };
}
