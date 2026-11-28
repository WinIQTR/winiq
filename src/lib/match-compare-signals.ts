import {
  accumulateMatchGameState,
  buildGameStateTip,
  emptyTeamGameStateTotals,
  pointsPerMatch,
  type TeamGameStateTotals,
} from "@/lib/game-state-resilience";
import { prisma } from "@/lib/prisma";
import {
  buildGoalsMinusXgTip,
  summarizeTeamXgEfficiency,
  type TeamXgEfficiency,
} from "@/lib/team-xg-efficiency";

export type Translate = (source: string) => string;

export type TeamCompareSide = {
  teamId: number;
  teamName: string;
  rank: number | null;
  points: number | null;
  played: number | null;
  xg: TeamXgEfficiency | null;
  gameState: TeamGameStateTotals;
  ppmAfterTrail: number | null;
  ppmAfterLead: number | null;
};

export type MatchCompareSignals = {
  home: TeamCompareSide;
  away: TeamCompareSide;
  tips: string[];
};

const HISTORY_LIMIT = 40;

/**
 * Season-to-date compare signals for a fixture: standings + goals−xG +
 * trail/lead resilience from stored MatchEvent rows.
 */
export async function buildMatchCompareSignals(options: {
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
  seasonId: number;
  before: Date;
  t: Translate;
}): Promise<MatchCompareSignals> {
  const { homeTeamId, awayTeamId, homeTeamName, awayTeamName, seasonId, before, t } =
    options;

  const [standings, finished, teamStats] = await Promise.all([
    prisma.leagueStanding.findMany({
      where: {
        seasonId,
        teamId: { in: [homeTeamId, awayTeamId] },
      },
      select: {
        teamId: true,
        rank: true,
        points: true,
        played: true,
      },
    }),
    prisma.match.findMany({
      where: {
        status: "FINISHED",
        seasonId,
        homeScore: { not: null },
        awayScore: { not: null },
        kickoffAt: { lt: before },
        OR: [
          { homeTeamId: { in: [homeTeamId, awayTeamId] } },
          { awayTeamId: { in: [homeTeamId, awayTeamId] } },
        ],
      },
      orderBy: { kickoffAt: "desc" },
      take: HISTORY_LIMIT,
      select: {
        id: true,
        homeTeamId: true,
        awayTeamId: true,
        homeScore: true,
        awayScore: true,
        matchEvents: {
          select: {
            id: true,
            teamId: true,
            elapsed: true,
            extra: true,
            type: true,
            detail: true,
          },
        },
      },
    }),
    prisma.matchTeamStatistic.findMany({
      where: {
        teamId: { in: [homeTeamId, awayTeamId] },
        expectedGoals: { not: null },
        match: {
          status: "FINISHED",
          seasonId,
          kickoffAt: { lt: before },
        },
      },
      orderBy: { match: { kickoffAt: "desc" } },
      take: HISTORY_LIMIT * 2,
      select: {
        teamId: true,
        expectedGoals: true,
        match: {
          select: {
            homeTeamId: true,
            awayTeamId: true,
            homeScore: true,
            awayScore: true,
          },
        },
      },
    }),
  ]);

  const standingByTeam = new Map(standings.map((row) => [row.teamId, row]));
  const totalsByTeam = new Map<number, TeamGameStateTotals>([
    [homeTeamId, emptyTeamGameStateTotals(homeTeamId)],
    [awayTeamId, emptyTeamGameStateTotals(awayTeamId)],
  ]);

  // Chronological oldest→newest for score-flow accumulation.
  for (const match of [...finished].reverse()) {
    if (match.homeScore == null || match.awayScore == null) continue;
    const homeBag =
      totalsByTeam.get(match.homeTeamId) ??
      emptyTeamGameStateTotals(match.homeTeamId);
    const awayBag =
      totalsByTeam.get(match.awayTeamId) ??
      emptyTeamGameStateTotals(match.awayTeamId);
    if (!totalsByTeam.has(match.homeTeamId)) totalsByTeam.set(match.homeTeamId, homeBag);
    if (!totalsByTeam.has(match.awayTeamId)) totalsByTeam.set(match.awayTeamId, awayBag);

    accumulateMatchGameState({
      events: match.matchEvents,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      homeTotals: homeBag,
      awayTotals: awayBag,
    });
  }

  const homeTotals = totalsByTeam.get(homeTeamId)!;
  const awayTotals = totalsByTeam.get(awayTeamId)!;

  const homeXgSamples = teamStats
    .filter((row) => row.teamId === homeTeamId)
    .map((row) => ({
      goalsFor: goalsForTeam(row.match, homeTeamId),
      expectedGoals: row.expectedGoals,
    }));
  const awayXgSamples = teamStats
    .filter((row) => row.teamId === awayTeamId)
    .map((row) => ({
      goalsFor: goalsForTeam(row.match, awayTeamId),
      expectedGoals: row.expectedGoals,
    }));

  const homeXg = summarizeTeamXgEfficiency(homeXgSamples);
  const awayXg = summarizeTeamXgEfficiency(awayXgSamples);

  const homeStanding = standingByTeam.get(homeTeamId) ?? null;
  const awayStanding = standingByTeam.get(awayTeamId) ?? null;

  const home: TeamCompareSide = {
    teamId: homeTeamId,
    teamName: homeTeamName,
    rank: homeStanding?.rank ?? null,
    points: homeStanding?.points ?? null,
    played: homeStanding?.played ?? null,
    xg: homeXg,
    gameState: homeTotals,
    ppmAfterTrail: pointsPerMatch(
      homeTotals.pointsAfterTrail,
      homeTotals.matchesTrailed,
    ),
    ppmAfterLead: pointsPerMatch(
      homeTotals.pointsAfterLead,
      homeTotals.matchesLed,
    ),
  };
  const away: TeamCompareSide = {
    teamId: awayTeamId,
    teamName: awayTeamName,
    rank: awayStanding?.rank ?? null,
    points: awayStanding?.points ?? null,
    played: awayStanding?.played ?? null,
    xg: awayXg,
    gameState: awayTotals,
    ppmAfterTrail: pointsPerMatch(
      awayTotals.pointsAfterTrail,
      awayTotals.matchesTrailed,
    ),
    ppmAfterLead: pointsPerMatch(
      awayTotals.pointsAfterLead,
      awayTotals.matchesLed,
    ),
  };

  const tips = [
    buildGameStateTip(homeTeamName, homeTotals, t),
    buildGameStateTip(awayTeamName, awayTotals, t),
    buildGoalsMinusXgTip(homeTeamName, homeXg, t),
    buildGoalsMinusXgTip(awayTeamName, awayXg, t),
    buildRankGapTip(home, away, t),
  ].filter((line): line is string => Boolean(line));

  return { home, away, tips: tips.slice(0, 4) };
}

function goalsForTeam(
  match: {
    homeTeamId: number;
    awayTeamId: number;
    homeScore: number | null;
    awayScore: number | null;
  },
  teamId: number,
): number {
  if (match.homeTeamId === teamId) return match.homeScore ?? 0;
  if (match.awayTeamId === teamId) return match.awayScore ?? 0;
  return 0;
}

function buildRankGapTip(
  home: TeamCompareSide,
  away: TeamCompareSide,
  t: Translate,
): string | null {
  if (home.rank == null || away.rank == null || home.points == null || away.points == null) {
    return null;
  }
  const gap = Math.abs(home.points - away.points);
  if (gap < 3 && Math.abs(home.rank - away.rank) < 2) {
    return t(
      "Table neighbours: {home} #{homeRank} ({homePts} pts) vs {away} #{awayRank} ({awayPts} pts).",
    )
      .replace("{home}", home.teamName)
      .replace("{homeRank}", String(home.rank))
      .replace("{homePts}", String(home.points))
      .replace("{away}", away.teamName)
      .replace("{awayRank}", String(away.rank))
      .replace("{awayPts}", String(away.points));
  }
  if (gap >= 8) {
    const leader = home.points >= away.points ? home : away;
    const trailer = home.points >= away.points ? away : home;
    return t(
      "{leader} lead the table gap by {gap} pts over {trailer}.",
    )
      .replace("{leader}", leader.teamName)
      .replace("{gap}", String(gap))
      .replace("{trailer}", trailer.teamName);
  }
  return null;
}
