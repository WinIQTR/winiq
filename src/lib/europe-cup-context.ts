import {
  getDomesticCompetitions,
  getEuropeanCompetitions,
} from "@/config/competitions";

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { classifyEuropeanRound } from "@/lib/european-competition-stage";
import {
  computeEuropeCupTableRanks,
  europeCupCodeForApiId,
  europeImpactCommentary,
  goalsForTeam,
  pickDomesticWindowAfterEurope,
  pickNextDomesticAfterEurope,
  type EuropeCupContextBundle,
  type PostEuropeDomesticDetailRow,
  type PostEuropeLeagueRow,
  type PostEuropeMatchStatsSnapshot,
  type TeamDomesticSeasonRow,
  type TeamEuropeCupProfile,
} from "@/lib/europe-cup-shared";
import { prisma } from "@/lib/prisma";

export type {
  DomesticVenueFilter,
  EuropeCupCode,
  EuropeCupMembership,
  TeamEuropeCupProfile,
  TeamDomesticSeasonRow,
  PostEuropeLeagueResult,
  PostEuropeLeagueRow,
  PostEuropeDomesticDetailRow,
  PostEuropeMatchStatsSnapshot,
  EuropeCupContextBundle,
  EuropeFollowBetTone,
  EuropeImpactTone,
} from "@/lib/europe-cup-shared";

export {
  computeEuropeCupTableRanks,
  consecutiveConcededSeriesLabel,
  EUROPE_FOLLOW_DIKKAT_REST_DAYS,
  europeCupCodeForApiId,
  europeCupLabel,
  europeCupRankLabel,
  europeCupTitle,
  europeFollowBetTone,
  europeFollowBetToneLabel,
  europeFollowBetToneNote,
  europeImpactCommentary,
  europeImpactToneLabel,
  filterDomesticByVenue,
  goalsForTeam,
  pickDomesticWindowAfterEurope,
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
  const { scored, conceded } = goalsForTeam(
    teamId,
    homeTeamId,
    homeScore,
    awayScore,
  );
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
    postEuropeDetailRows: [],
    domesticSeasonRows: [],
    summary: {
      teamsInEurope: 0,
      postEuropeSamples: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      detailSamples: 0,
      domesticSeasonSamples: 0,
    },
  };
}

function snapshotFromStat(row: {
  shots: number | null;
  shotsOnTarget: number | null;
  possession: number | null;
  expectedGoals: number | null;
} | null | undefined): PostEuropeMatchStatsSnapshot | null {
  if (!row) return null;
  const hasAny =
    row.shots != null ||
    row.shotsOnTarget != null ||
    row.possession != null ||
    row.expectedGoals != null;
  if (!hasAny) return null;
  return {
    shots: row.shots,
    shotsOnTarget: row.shotsOnTarget,
    possession: row.possession,
    expectedGoals: row.expectedGoals,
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
  const postEuropeDetailRows: PostEuropeDomesticDetailRow[] = [];
  const domesticSeasonRows: TeamDomesticSeasonRow[] = [];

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

    // Team detail: ALL domestic matches after each Europe fixture
    // (window ends at the team's next Europe kickoff, or season end).
    const europeByTeam = new Map<number, MatchRow[]>();
    for (const europe of finishedEurope) {
      for (const team of [europe.homeTeam, europe.awayTeam]) {
        const list = europeByTeam.get(team.id) ?? [];
        list.push(europe);
        europeByTeam.set(team.id, list);
      }
    }

    for (const [teamId, teamEurope] of europeByTeam) {
      const profile = byTeamId.get(teamId);
      if (!profile) continue;
      const ordered = [...teamEurope].sort(
        (left, right) => left.kickoffAt.getTime() - right.kickoffAt.getTime(),
      );

      for (let i = 0; i < ordered.length; i += 1) {
        const europe = ordered[i]!;
        const code = europeCupCodeForApiId(europe.season.league.apiId);
        if (!code) continue;
        if (europe.homeScore === null || europe.awayScore === null) continue;

        const nextEurope = ordered[i + 1] ?? null;
        const window = pickDomesticWindowAfterEurope(
          teamId,
          europe.kickoffAt,
          nextEurope?.kickoffAt ?? null,
          domesticMatches,
        );

        const europeOpponent =
          europe.homeTeamId === teamId
            ? europe.awayTeam.name
            : europe.homeTeam.name;

        let consecutiveConceded = 0;
        window.forEach((league, index) => {
          if (league.homeScore === null || league.awayScore === null) return;
          const goals = goalsForTeam(
            teamId,
            league.homeTeamId,
            league.homeScore,
            league.awayScore,
          );
          const conceded = goals.conceded > 0;
          consecutiveConceded = conceded ? consecutiveConceded + 1 : 0;
          const result = resultForTeam(
            teamId,
            league.homeTeamId,
            league.homeScore,
            league.awayScore,
          );
          const restDays = restDaysBetween(europe.kickoffAt, league.kickoffAt);
          const impact = europeImpactCommentary({
            restDays,
            result,
            conceded,
            consecutiveConceded,
            isFirstAfterEurope: index === 0,
          });
          const opponent =
            league.homeTeamId === teamId
              ? league.awayTeam.name
              : league.homeTeam.name;
          const isHome = league.homeTeamId === teamId;

          postEuropeDetailRows.push({
            teamId,
            teamName: profile.teamName,
            cupCode: code,
            cupName: europe.season.league.name,
            europeMatchId: europe.id,
            europeKickoffAt: europe.kickoffAt,
            europeOpponent,
            europeScoreLabel: scoreLabel(europe.homeScore, europe.awayScore),
            leagueMatchId: league.id,
            leagueName: league.season.league.name,
            leagueKickoffAt: league.kickoffAt,
            leagueOpponent: opponent,
            leagueScoreLabel: scoreLabel(league.homeScore, league.awayScore),
            result,
            restDays,
            goalsScored: goals.scored,
            goalsConceded: goals.conceded,
            conceded,
            isHome,
            domesticIndex: index + 1,
            consecutiveConceded,
            impactTone: impact.tone,
            commentaryTr: impact.commentaryTr,
            commentaryEn: impact.commentaryEn,
            hasTeamStats: false,
            teamStats: null,
          });
        });
      }
    }

    // Full domestic season rows (includes pre-first-Europe matches).
    const afterEuropeByMatch = new Map<
      number,
      {
        europeMatchId: number;
        europeOpponent: string;
        europeScoreLabel: string;
      }
    >();
    for (const row of postEuropeDetailRows) {
      if (!afterEuropeByMatch.has(row.leagueMatchId)) {
        afterEuropeByMatch.set(row.leagueMatchId, {
          europeMatchId: row.europeMatchId,
          europeOpponent: row.europeOpponent,
          europeScoreLabel: row.europeScoreLabel,
        });
      }
    }

    for (const league of domesticMatches) {
      if (league.homeScore === null || league.awayScore === null) continue;
      for (const teamId of [league.homeTeamId, league.awayTeamId]) {
        const profile = byTeamId.get(teamId);
        if (!profile) continue;
        const isHome = league.homeTeamId === teamId;
        const goals = goalsForTeam(
          teamId,
          league.homeTeamId,
          league.homeScore,
          league.awayScore,
        );
        const after = afterEuropeByMatch.get(league.id) ?? null;
        domesticSeasonRows.push({
          teamId,
          teamName: profile.teamName,
          matchId: league.id,
          kickoffAt: league.kickoffAt,
          leagueName: league.season.league.name,
          opponent: isHome ? league.awayTeam.name : league.homeTeam.name,
          scoreLabel: scoreLabel(league.homeScore, league.awayScore),
          result: resultForTeam(
            teamId,
            league.homeTeamId,
            league.homeScore,
            league.awayScore,
          ),
          isHome,
          goalsScored: goals.scored,
          goalsConceded: goals.conceded,
          conceded: goals.conceded > 0,
          afterEuropeMatchId: after?.europeMatchId ?? null,
          afterEuropeOpponent: after?.europeOpponent ?? null,
          afterEuropeScoreLabel: after?.europeScoreLabel ?? null,
          hasTeamStats: false,
          teamStats: null,
        });
      }
    }

    const statsMatchIds = [
      ...new Set([
        ...postEuropeDetailRows.map((row) => row.leagueMatchId),
        ...domesticSeasonRows.map((row) => row.matchId),
      ]),
    ];
    if (statsMatchIds.length > 0) {
      const statsRows = await prisma.matchTeamStatistic.findMany({
        where: {
          matchId: { in: statsMatchIds },
          teamId: { in: teamIds },
        },
        select: {
          matchId: true,
          teamId: true,
          shots: true,
          shotsOnTarget: true,
          possession: true,
          expectedGoals: true,
        },
      });
      const statsByKey = new Map<string, (typeof statsRows)[number]>();
      for (const row of statsRows) {
        statsByKey.set(`${row.matchId}:${row.teamId}`, row);
      }
      for (const row of postEuropeDetailRows) {
        const found = statsByKey.get(`${row.leagueMatchId}:${row.teamId}`);
        const snapshot = snapshotFromStat(found);
        row.hasTeamStats = snapshot != null;
        row.teamStats = snapshot;
      }
      for (const row of domesticSeasonRows) {
        const found = statsByKey.get(`${row.matchId}:${row.teamId}`);
        const snapshot = snapshotFromStat(found);
        row.hasTeamStats = snapshot != null;
        row.teamStats = snapshot;
      }
    }
  }

  postEuropeRows.sort(
    (left, right) => right.leagueKickoffAt.getTime() - left.leagueKickoffAt.getTime(),
  );
  postEuropeDetailRows.sort(
    (left, right) =>
      left.teamName.localeCompare(right.teamName) ||
      left.europeKickoffAt.getTime() - right.europeKickoffAt.getTime() ||
      left.leagueKickoffAt.getTime() - right.leagueKickoffAt.getTime(),
  );
  domesticSeasonRows.sort(
    (left, right) =>
      left.teamName.localeCompare(right.teamName) ||
      left.kickoffAt.getTime() - right.kickoffAt.getTime(),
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
    postEuropeDetailRows,
    domesticSeasonRows,
    summary: {
      teamsInEurope: byTeamId.size,
      postEuropeSamples: postEuropeRows.length,
      wins,
      draws,
      losses,
      detailSamples: postEuropeDetailRows.length,
      domesticSeasonSamples: domesticSeasonRows.length,
    },
  };
}
