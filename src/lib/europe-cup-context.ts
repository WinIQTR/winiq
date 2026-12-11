import {
  getDomesticCompetitions,
  getEuropeanCompetitions,
} from "@/config/competitions";

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { classifyEuropeanRound } from "@/lib/european-competition-stage";
import {
  computeEuropeCupTableRanks,
  europeCupCodeForApiId,
  pickNextDomesticAfterEurope,
  type EuropeCupContextBundle,
  type PostEuropeLeagueRow,
  type TeamEuropeCupProfile,
} from "@/lib/europe-cup-shared";
import { prisma } from "@/lib/prisma";

export type {
  EuropeCupCode,
  EuropeCupMembership,
  TeamEuropeCupProfile,
  PostEuropeLeagueResult,
  PostEuropeLeagueRow,
  EuropeCupContextBundle,
  EuropeFollowBetTone,
} from "@/lib/europe-cup-shared";

export {
  computeEuropeCupTableRanks,
  EUROPE_FOLLOW_DIKKAT_REST_DAYS,
  europeCupCodeForApiId,
  europeCupLabel,
  europeCupRankLabel,
  europeCupTitle,
  europeFollowBetTone,
  europeFollowBetToneLabel,
  europeFollowBetToneNote,
  pickNextDomesticAfterEurope,
  postEuropeResultLabel,
  postEuropeResultTitle,
} from "@/lib/europe-cup-shared";

type MatchRow = {
  id: number;
  kickoffAt: Date;
  status: string;
  round?: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homeTeamId: number;
  awayTeamId: number;
  homeTeam: { id: number; name: string };
  awayTeam: { id: number; name: string };
  season: {
    league: {
      apiId: number;
      name: string;
    };
  };
};

function scoreLabel(
  homeScore: number | null,
  awayScore: number | null,
): string {
  if (homeScore === null || awayScore === null) return "–";
  return `${homeScore}-${awayScore}`;
}

function resultForTeam(
  teamId: number,
  homeTeamId: number,
  homeScore: number,
  awayScore: number,
): PostEuropeLeagueRow["result"] {
  const isHome = teamId === homeTeamId;
  const scored = isHome ? homeScore : awayScore;
  const conceded = isHome ? awayScore : homeScore;
  if (scored > conceded) return "W";
  if (scored < conceded) return "L";
  return "D";
}

function restDaysBetween(from: Date, to: Date): number {
  const ms = to.getTime() - from.getTime();
  return Math.max(0, Math.round(ms / (24 * 60 * 60 * 1000)));
}

function emptyBundle(seasonYear: number): EuropeCupContextBundle {
  return {
    seasonYear,
    byTeamId: {},
    postEuropeRows: [],
    summary: {
      teamsInEurope: 0,
      postEuropeSamples: 0,
      wins: 0,
      draws: 0,
      losses: 0,
    },
  };
}

export async function loadEuropeCupContext(
  seasonYear: number = ACTIVE_SEASON_YEAR,
): Promise<EuropeCupContextBundle> {
  const europeanApiIds = getEuropeanCompetitions().map((item) => item.apiId);
  const domesticApiIds = getDomesticCompetitions().map((item) => item.apiId);

  if (europeanApiIds.length === 0) {
    return emptyBundle(seasonYear);
  }

  const europeanMatches = (await prisma.match.findMany({
    where: {
      season: {
        year: seasonYear,
        league: { apiId: { in: europeanApiIds } },
      },
    },
    select: {
      id: true,
      kickoffAt: true,
      status: true,
      round: true,
      homeScore: true,
      awayScore: true,
      homeTeamId: true,
      awayTeamId: true,
      homeTeam: { select: { id: true, name: true } },
      awayTeam: { select: { id: true, name: true } },
      season: {
        select: {
          league: { select: { apiId: true, name: true } },
        },
      },
    },
    orderBy: { kickoffAt: "asc" },
  })) as MatchRow[];

  const tableRanks = computeEuropeCupTableRanks(
    europeanMatches.map((match) => ({
      status: match.status,
      round: match.round,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      leagueApiId: match.season.league.apiId,
    })),
    classifyEuropeanRound,
  );

  const byTeamId = new Map<number, TeamEuropeCupProfile>();

  for (const match of europeanMatches) {
    const code = europeCupCodeForApiId(match.season.league.apiId);
    if (!code) continue;

    const competition = getEuropeanCompetitions().find(
      (item) => item.apiId === match.season.league.apiId,
    );
    if (!competition) continue;

    for (const team of [match.homeTeam, match.awayTeam]) {
      let profile = byTeamId.get(team.id);
      if (!profile) {
        profile = { teamId: team.id, teamName: team.name, cups: [] };
        byTeamId.set(team.id, profile);
      }
      let cup = profile.cups.find((item) => item.code === code);
      if (!cup) {
        cup = {
          code,
          apiId: competition.apiId,
          name: competition.name,
          shortName: competition.shortName,
          matchesPlayed: 0,
          tableRank: tableRanks.get(team.id)?.[code] ?? null,
        };
        profile.cups.push(cup);
      }
      cup.matchesPlayed += 1;
      cup.tableRank = tableRanks.get(team.id)?.[code] ?? cup.tableRank;
    }
  }

  for (const profile of byTeamId.values()) {
    profile.cups.sort((left, right) => left.apiId - right.apiId);
  }

  const teamIds = [...byTeamId.keys()];
  const postEuropeRows: PostEuropeLeagueRow[] = [];

  if (teamIds.length > 0 && domesticApiIds.length > 0) {
    const domesticMatches = (await prisma.match.findMany({
      where: {
        status: "FINISHED",
        homeScore: { not: null },
        awayScore: { not: null },
        OR: [
          { homeTeamId: { in: teamIds } },
          { awayTeamId: { in: teamIds } },
        ],
        season: {
          year: seasonYear,
          league: { apiId: { in: domesticApiIds } },
        },
      },
      select: {
        id: true,
        kickoffAt: true,
        status: true,
        homeScore: true,
        awayScore: true,
        homeTeamId: true,
        awayTeamId: true,
        homeTeam: { select: { id: true, name: true } },
        awayTeam: { select: { id: true, name: true } },
        season: {
          select: {
            league: { select: { apiId: true, name: true } },
          },
        },
      },
      orderBy: { kickoffAt: "asc" },
    })) as MatchRow[];

    const finishedEurope = europeanMatches.filter(
      (match) =>
        match.status === "FINISHED" &&
        match.homeScore !== null &&
        match.awayScore !== null,
    );

    for (const europe of finishedEurope) {
      const code = europeCupCodeForApiId(europe.season.league.apiId);
      if (!code) continue;

      for (const team of [europe.homeTeam, europe.awayTeam]) {
        const next = pickNextDomesticAfterEurope(
          team.id,
          europe.kickoffAt,
          domesticMatches,
        );
        if (!next || next.homeScore === null || next.awayScore === null) continue;

        const opponent =
          next.homeTeamId === team.id ? next.awayTeam.name : next.homeTeam.name;
        const europeOpponent =
          europe.homeTeamId === team.id
            ? europe.awayTeam.name
            : europe.homeTeam.name;

        postEuropeRows.push({
          teamId: team.id,
          teamName: team.name,
          cupCode: code,
          cupName: europe.season.league.name,
          europeMatchId: europe.id,
          europeKickoffAt: europe.kickoffAt,
          europeOpponent,
          europeScoreLabel: scoreLabel(europe.homeScore, europe.awayScore),
          leagueMatchId: next.id,
          leagueName: next.season.league.name,
          leagueKickoffAt: next.kickoffAt,
          leagueOpponent: opponent,
          leagueScoreLabel: scoreLabel(next.homeScore, next.awayScore),
          result: resultForTeam(
            team.id,
            next.homeTeamId,
            next.homeScore,
            next.awayScore,
          ),
          restDays: restDaysBetween(europe.kickoffAt, next.kickoffAt),
        });
      }
    }
  }

  postEuropeRows.sort(
    (left, right) => right.leagueKickoffAt.getTime() - left.leagueKickoffAt.getTime(),
  );

  const wins = postEuropeRows.filter((row) => row.result === "W").length;
  const draws = postEuropeRows.filter((row) => row.result === "D").length;
  const losses = postEuropeRows.filter((row) => row.result === "L").length;

  const byTeamIdRecord: Record<number, TeamEuropeCupProfile> = {};
  for (const [teamId, profile] of byTeamId.entries()) {
    byTeamIdRecord[teamId] = profile;
  }

  return {
    seasonYear,
    byTeamId: byTeamIdRecord,
    postEuropeRows,
    summary: {
      teamsInEurope: byTeamId.size,
      postEuropeSamples: postEuropeRows.length,
      wins,
      draws,
      losses,
    },
  };
}
