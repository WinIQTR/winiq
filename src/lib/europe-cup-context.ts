import {
  getDomesticCompetitions,
  getEuropeanCompetitions,
} from "@/config/competitions";

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";

export type EuropeCupCode = "UCL" | "UEL" | "UECL";

export type EuropeCupMembership = {
  code: EuropeCupCode;
  apiId: number;
  name: string;
  shortName: string;
  matchesPlayed: number;
};

export type TeamEuropeCupProfile = {
  teamId: number;
  teamName: string;
  cups: EuropeCupMembership[];
};

export type PostEuropeLeagueResult = "W" | "D" | "L";

export type PostEuropeLeagueRow = {
  teamId: number;
  teamName: string;
  cupCode: EuropeCupCode;
  cupName: string;
  europeMatchId: number;
  europeKickoffAt: Date;
  europeOpponent: string;
  europeScoreLabel: string;
  leagueMatchId: number;
  leagueName: string;
  leagueKickoffAt: Date;
  leagueOpponent: string;
  leagueScoreLabel: string;
  result: PostEuropeLeagueResult;
  restDays: number;
};

export type EuropeCupContextBundle = {
  seasonYear: number;
  byTeamId: Record<number, TeamEuropeCupProfile>;
  postEuropeRows: PostEuropeLeagueRow[];
  summary: {
    teamsInEurope: number;
    postEuropeSamples: number;
    wins: number;
    draws: number;
    losses: number;
  };
};

type MatchRow = {
  id: number;
  kickoffAt: Date;
  status: string;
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
      shortName?: string | null;
    };
  };
};

export function europeCupCodeForApiId(apiId: number): EuropeCupCode | null {
  const competition = getEuropeanCompetitions().find((item) => item.apiId === apiId);
  if (!competition) return null;
  if (competition.shortName === "UCL" || apiId === 2) return "UCL";
  if (competition.shortName === "UEL" || apiId === 3) return "UEL";
  if (competition.shortName === "UECL" || apiId === 848) return "UECL";
  // Future European cups added to ACTIVE still get a stable short label.
  return (competition.shortName as EuropeCupCode) || null;
}

export function europeCupLabel(
  code: EuropeCupCode,
  locale: "tr" | "en" = "tr",
): string {
  if (locale === "en") {
    if (code === "UCL") return "UCL";
    if (code === "UEL") return "UEL";
    return "UECL";
  }
  if (code === "UCL") return "ŞL";
  if (code === "UEL") return "AL";
  return "KL";
}

export function europeCupTitle(
  code: EuropeCupCode,
  locale: "tr" | "en" = "tr",
): string {
  if (code === "UCL") {
    return locale === "tr" ? "Şampiyonlar Ligi" : "Champions League";
  }
  if (code === "UEL") {
    return locale === "tr" ? "Avrupa Ligi" : "Europa League";
  }
  return locale === "tr" ? "Konferans Ligi" : "Conference League";
}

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
): PostEuropeLeagueResult {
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

/**
 * Pure helper: after a European kickoff, pick the next finished domestic
 * league match for the same team (used by loaders + selftests).
 */
export function pickNextDomesticAfterEurope<T extends {
  id: number;
  kickoffAt: Date;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  homeTeamId: number;
  awayTeamId: number;
}>(
  teamId: number,
  europeKickoffAt: Date,
  domesticMatches: readonly T[],
): T | null {
  const next = domesticMatches
    .filter(
      (match) =>
        (match.homeTeamId === teamId || match.awayTeamId === teamId) &&
        match.status === "FINISHED" &&
        match.homeScore !== null &&
        match.awayScore !== null &&
        match.kickoffAt.getTime() > europeKickoffAt.getTime(),
    )
    .sort((left, right) => left.kickoffAt.getTime() - right.kickoffAt.getTime())[0];
  return next ?? null;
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
        };
        profile.cups.push(cup);
      }
      cup.matchesPlayed += 1;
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

export function serializeEuropeCupContext(
  bundle: EuropeCupContextBundle,
): EuropeCupContextBundle & {
  postEuropeRows: Array<
    Omit<PostEuropeLeagueRow, "europeKickoffAt" | "leagueKickoffAt"> & {
      europeKickoffAt: string;
      leagueKickoffAt: string;
    }
  >;
} {
  return {
    ...bundle,
    postEuropeRows: bundle.postEuropeRows.map((row) => ({
      ...row,
      europeKickoffAt: row.europeKickoffAt.toISOString(),
      leagueKickoffAt: row.leagueKickoffAt.toISOString(),
    })),
  };
}
