/**
 * Finished-match intel from Neon: pairwise MatchTeamStatistic,
 * event goal bins, optional momentum proxy, lineup XI + player ratings/MV.
 */

import { prisma } from "@/lib/prisma";
import {
  buildGoalMinuteBins,
  buildMomentumProxy,
  buildPairStatRows,
  type GoalMinuteBin,
  type MatchMomentumPoint,
  type PairStatRow,
} from "@/lib/team-knowledge-pool-shared";

export type FinishedMatchLineupPlayer = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  shirtNumber: number | null;
  position: string | null;
  starter: boolean;
  captain: boolean;
  rating: number | null;
  nationality: string | null;
  age: number | null;
  heightCm: number | null;
  marketValue: number | null;
  marketValueCurrency: string | null;
};

export type FinishedMatchLineupSide = {
  teamId: number;
  teamName: string;
  formation: string | null;
  confirmed: boolean;
  players: FinishedMatchLineupPlayer[];
};

export type FinishedMatchIntel = {
  matchId: number;
  finished: boolean;
  homeTeamId: number;
  awayTeamId: number;
  homeName: string;
  awayName: string;
  pairStats: PairStatRow[];
  goalBins: GoalMinuteBin[];
  hasGoalTimes: boolean;
  momentum: MatchMomentumPoint[] | null;
  lineups: {
    home: FinishedMatchLineupSide | null;
    away: FinishedMatchLineupSide | null;
  };
  tv: { available: false; note: string };
  gaps: string[];
};

function ageFromBirth(birthDate: Date | null): number | null {
  if (!birthDate) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const m = now.getUTCMonth() - birthDate.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 && age < 60 ? age : null;
}

export async function loadFinishedMatchIntel(
  matchId: number,
): Promise<FinishedMatchIntel | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      status: true,
      homeTeamId: true,
      awayTeamId: true,
      homeTeam: { select: { id: true, name: true } },
      awayTeam: { select: { id: true, name: true } },
      teamStatistics: {
        select: {
          teamId: true,
          possession: true,
          shots: true,
          shotsOnTarget: true,
          corners: true,
          fouls: true,
          yellowCards: true,
          redCards: true,
          expectedGoals: true,
          offsides: true,
        },
      },
      matchEvents: {
        orderBy: [{ elapsed: "asc" }, { id: "asc" }],
        select: {
          elapsed: true,
          teamId: true,
          type: true,
          detail: true,
        },
      },
      lineups: {
        orderBy: { updatedAt: "desc" },
        select: {
          teamId: true,
          formation: true,
          isConfirmed: true,
          status: true,
          players: {
            select: {
              playerId: true,
              starter: true,
              captain: true,
              shirtNumber: true,
              position: true,
              player: {
                select: {
                  id: true,
                  name: true,
                  photoUrl: true,
                  nationality: true,
                  birthDate: true,
                  age: true,
                  heightCm: true,
                  marketValue: true,
                  marketValueCurrency: true,
                },
              },
            },
          },
        },
      },
      playerPerformances: {
        select: {
          teamId: true,
          playerId: true,
          rating: true,
          passes: true,
          duelsWon: true,
          saves: true,
        },
      },
    },
  });

  if (!match) return null;

  const gaps: string[] = [];
  const finished = match.status === "FINISHED";

  const homeStat = match.teamStatistics.find((s) => s.teamId === match.homeTeamId);
  const awayStat = match.teamStatistics.find((s) => s.teamId === match.awayTeamId);

  const homePerf = match.playerPerformances.filter((p) => p.teamId === match.homeTeamId);
  const awayPerf = match.playerPerformances.filter((p) => p.teamId === match.awayTeamId);

  const sum = (rows: typeof homePerf, key: "passes" | "duelsWon" | "saves") => {
    if (!rows.length) return null;
    return rows.reduce((acc, r) => acc + (r[key] ?? 0), 0);
  };

  const pairStats = buildPairStatRows({
    home: homeStat
      ? {
          ...homeStat,
          passes: sum(homePerf, "passes"),
          duelsWon: sum(homePerf, "duelsWon"),
          saves: sum(homePerf, "saves"),
        }
      : null,
    away: awayStat
      ? {
          ...awayStat,
          passes: sum(awayPerf, "passes"),
          duelsWon: sum(awayPerf, "duelsWon"),
          saves: sum(awayPerf, "saves"),
        }
      : null,
  });

  if (!homeStat || !awayStat) {
    gaps.push("MatchTeamStatistic incomplete for this fixture.");
  }

  const goalBins = buildGoalMinuteBins(
    match.matchEvents,
    match.homeTeamId,
    match.awayTeamId,
  );
  const hasGoalTimes = match.matchEvents.some(
    (e) => e.type.toLowerCase() === "goal",
  );
  if (!hasGoalTimes) {
    gaps.push("No Goal MatchEvent rows — 15′ bins empty.");
  }

  const momentum = buildMomentumProxy(
    match.matchEvents,
    match.homeTeamId,
    match.awayTeamId,
  );
  if (!momentum) {
    gaps.push("Momentum skipped: need ≥3 goal/card/VAR events.");
  }

  const ratingByPlayer = new Map(
    match.playerPerformances.map((p) => [p.playerId, p.rating]),
  );

  const pickLineup = (teamId: number): FinishedMatchLineupSide | null => {
    const candidates = match.lineups.filter((l) => l.teamId === teamId);
    if (!candidates.length) return null;
    const preferred =
      candidates.find((l) => l.isConfirmed) ??
      candidates.find((l) => l.status === "CONFIRMED") ??
      candidates[0]!;
    const teamName =
      teamId === match.homeTeamId ? match.homeTeam.name : match.awayTeam.name;
    return {
      teamId,
      teamName,
      formation: preferred.formation,
      confirmed: preferred.isConfirmed || preferred.status === "CONFIRMED",
      players: preferred.players.map((lp) => {
        const mv = lp.player.marketValue;
        return {
          playerId: lp.playerId,
          name: lp.player.name,
          photoUrl: lp.player.photoUrl,
          shirtNumber: lp.shirtNumber,
          position: lp.position,
          starter: lp.starter,
          captain: lp.captain,
          rating: ratingByPlayer.get(lp.playerId) ?? null,
          nationality: lp.player.nationality,
          age: lp.player.age ?? ageFromBirth(lp.player.birthDate),
          heightCm: lp.player.heightCm,
          marketValue:
            mv != null && Number.isFinite(Number(mv)) ? Number(mv) : null,
          marketValueCurrency: lp.player.marketValueCurrency,
        };
      }),
    };
  };

  const homeLineup = pickLineup(match.homeTeamId);
  const awayLineup = pickLineup(match.awayTeamId);
  if (!homeLineup && !awayLineup) {
    gaps.push("No Lineup rows for this match.");
  }

  gaps.push("TV/broadcast: API-Football TV not stored on Match — empty by design.");
  gaps.push("Heatmap / shot map coordinates not in Neon.");

  return {
    matchId: match.id,
    finished,
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    homeName: match.homeTeam.name,
    awayName: match.awayTeam.name,
    pairStats,
    goalBins,
    hasGoalTimes,
    momentum,
    lineups: { home: homeLineup, away: awayLineup },
    tv: {
      available: false,
      note: "Broadcast / TV schedule is not in Neon (API-Football TV unused).",
    },
    gaps,
  };
}
