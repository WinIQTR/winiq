import { prisma } from "@/lib/prisma";
import {
  countMarginalResults,
  MARGINAL_GD_THRESHOLD,
} from "@/lib/team-form-margin";
import type { FormResult, TeamFormMaps } from "@/lib/team-recent-form-types";

export type { FormResult, TeamFormMaps };
export { countMarginalResults, MARGINAL_GD_THRESHOLD };

function pushResult(map: Map<number, FormResult[]>, teamId: number, result: FormResult) {
  const existing = map.get(teamId);
  if (existing) existing.push(result);
  else map.set(teamId, [result]);
}

function pushGd(map: Map<number, number[]>, teamId: number, gd: number) {
  const existing = map.get(teamId);
  if (existing) existing.push(gd);
  else map.set(teamId, [gd]);
}

function trimMaps(maps: TeamFormMaps, lastN: number) {
  for (const map of [maps.overall, maps.home, maps.away]) {
    for (const [teamId, results] of map) {
      map.set(teamId, results.slice(-lastN));
    }
  }
  for (const map of [maps.overallGd, maps.homeGd, maps.awayGd]) {
    for (const [teamId, values] of map) {
      map.set(teamId, values.slice(-lastN));
    }
  }
}

/**
 * One DB query → overall / home / away form strips + signed GD
 * (oldest→newest, trimmed to lastN).
 */
export async function buildTeamFormMaps(
  seasonYear: number,
  before: Date = new Date(),
  lastN = 5,
): Promise<TeamFormMaps> {
  const finishedMatches = await prisma.match.findMany({
    where: {
      status: "FINISHED",
      homeScore: { not: null },
      awayScore: { not: null },
      kickoffAt: { lt: before },
      season: { year: seasonYear },
    },
    select: {
      homeTeamId: true,
      awayTeamId: true,
      homeScore: true,
      awayScore: true,
      kickoffAt: true,
    },
    orderBy: { kickoffAt: "asc" },
  });

  const maps: TeamFormMaps = {
    overall: new Map(),
    home: new Map(),
    away: new Map(),
    overallGd: new Map(),
    homeGd: new Map(),
    awayGd: new Map(),
  };

  for (const match of finishedMatches) {
    if (match.homeScore === null || match.awayScore === null) continue;

    const homeGd = match.homeScore - match.awayScore;
    const awayGd = -homeGd;

    let homeResult: FormResult;
    let awayResult: FormResult;
    if (homeGd > 0) {
      homeResult = "W";
      awayResult = "L";
    } else if (homeGd < 0) {
      homeResult = "L";
      awayResult = "W";
    } else {
      homeResult = "D";
      awayResult = "D";
    }

    pushResult(maps.overall, match.homeTeamId, homeResult);
    pushResult(maps.overall, match.awayTeamId, awayResult);
    pushResult(maps.home, match.homeTeamId, homeResult);
    pushResult(maps.away, match.awayTeamId, awayResult);

    pushGd(maps.overallGd, match.homeTeamId, homeGd);
    pushGd(maps.overallGd, match.awayTeamId, awayGd);
    pushGd(maps.homeGd, match.homeTeamId, homeGd);
    pushGd(maps.awayGd, match.awayTeamId, awayGd);
  }

  trimMaps(maps, lastN);
  return maps;
}

/**
 * Verilen sezon için tüm bitmiş maçları tek seferde çekip her takımın
 * son 5 maçtaki performansını (kronolojik sırayla) hesaplar.
 */
export async function buildTeamFormMap(
  seasonYear: number,
  before: Date = new Date(),
): Promise<Map<number, FormResult[]>> {
  const maps = await buildTeamFormMaps(seasonYear, before, 5);
  return maps.overall;
}
