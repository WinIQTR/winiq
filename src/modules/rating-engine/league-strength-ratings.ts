/**
 * Neon-first league strength ratings from finished matches already in Postgres.
 * No API-Football calls — quota safe.
 */

import { prisma } from "@/lib/prisma";
import { computeColleyRatings } from "./colley-rating";
import { computeMasseyRatings } from "./massey-rating";
import { computeChronologicalPi } from "./pi-rating";
import type {
  StrengthMatchInput,
  StrengthRatingMethod,
  StrengthRatingTable,
} from "./strength-types";

export type LeagueStrengthBundle = {
  leagueId: number;
  seasonYear: number | null;
  beforeKickoff: Date | null;
  matchesUsed: number;
  pi: StrengthRatingTable;
  massey: StrengthRatingTable;
  colley: StrengthRatingTable;
};

async function loadFinishedStrengthMatches(options: {
  leagueId: number;
  seasonYear?: number | null;
  beforeKickoff?: Date | null;
  limit?: number;
}): Promise<StrengthMatchInput[]> {
  const matches = await prisma.match.findMany({
    where: {
      status: "FINISHED",
      homeScore: { not: null },
      awayScore: { not: null },
      season: {
        leagueId: options.leagueId,
        ...(options.seasonYear != null
          ? { year: options.seasonYear }
          : {}),
      },
      ...(options.beforeKickoff
        ? { kickoffAt: { lt: options.beforeKickoff } }
        : {}),
    },
    select: {
      id: true,
      kickoffAt: true,
      homeTeamId: true,
      awayTeamId: true,
      homeScore: true,
      awayScore: true,
    },
    orderBy: { kickoffAt: "asc" },
    take: options.limit ?? 2000,
  });

  return matches
    .filter(
      (match) =>
        match.homeScore != null &&
        match.awayScore != null &&
        Number.isFinite(match.homeScore) &&
        Number.isFinite(match.awayScore),
    )
    .map((match) => ({
      matchId: match.id,
      kickoffAt: match.kickoffAt,
      homeTeamId: String(match.homeTeamId),
      awayTeamId: String(match.awayTeamId),
      homeScore: match.homeScore!,
      awayScore: match.awayScore!,
    }));
}

export async function computeLeagueStrengthRatings(options: {
  leagueId: number;
  seasonYear?: number | null;
  beforeKickoff?: Date | null;
  limit?: number;
}): Promise<LeagueStrengthBundle> {
  const fixtures = await loadFinishedStrengthMatches(options);
  const pi = computeChronologicalPi(fixtures).table;
  const massey = computeMasseyRatings(fixtures);
  const colley = computeColleyRatings(fixtures);

  return {
    leagueId: options.leagueId,
    seasonYear: options.seasonYear ?? null,
    beforeKickoff: options.beforeKickoff ?? null,
    matchesUsed: fixtures.length,
    pi,
    massey,
    colley,
  };
}

export function pickStrengthTable(
  bundle: LeagueStrengthBundle,
  method: StrengthRatingMethod = "massey",
): StrengthRatingTable {
  if (method === "pi") return bundle.pi;
  if (method === "colley") return bundle.colley;
  return bundle.massey;
}
