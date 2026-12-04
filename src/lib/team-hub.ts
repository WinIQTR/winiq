/**
 * Neon-only team hub loader (Mackolik shape, WinIQ data).
 * No per-view API-Football calls — Free plan safe.
 */

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";
import {
  buildTeamStreakFacts,
  samplesFromScores,
  type StreakFact,
  type TeamMatchSample,
} from "@/lib/team-streak-facts-shared";

export type TeamHubMatchRow = {
  id: number;
  kickoffAt: string;
  status: string;
  round: string | null;
  leagueName: string;
  isHome: boolean;
  opponentId: number;
  opponentName: string;
  opponentLogoUrl: string | null;
  homeScore: number | null;
  awayScore: number | null;
  halfTimeHomeScore: number | null;
  halfTimeAwayScore: number | null;
  /** IY label e.g. "1-0" or null when HT missing / not finished. */
  iy: string | null;
  /** 2.5AÜ: Ü / A / null */
  over25: "Ü" | "A" | null;
  /** KG: Var / Yok / null */
  btts: "Var" | "Yok" | null;
  /** G / B / M from team perspective; null if not finished. */
  result: "G" | "B" | "M" | null;
};

export type TeamHubStanding = {
  rank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: string | null;
  groupName: string;
  leagueName: string;
  seasonYear: number;
};

export type TeamHubProfile = {
  id: number;
  apiId: number;
  name: string;
  shortName: string | null;
  logoUrl: string | null;
  founded: number | null;
  countryName: string | null;
  venueName: string | null;
  venueCity: string | null;
  venueCapacity: number | null;
  venueSurface: string | null;
  venueImageUrl: string | null;
  /** Present only when already in Neon — never fetched per pageview. */
  coachName: string | null;
};

export type TeamHubData = {
  profile: TeamHubProfile;
  standing: TeamHubStanding | null;
  matches: TeamHubMatchRow[];
  streakFacts: StreakFact[];
};

function formatHt(
  home: number | null,
  away: number | null,
): string | null {
  if (home == null || away == null) return null;
  return `${home}-${away}`;
}

function deriveMarketFlags(input: {
  homeScore: number | null;
  awayScore: number | null;
  isHome: boolean;
}): Pick<TeamHubMatchRow, "over25" | "btts" | "result"> {
  const { homeScore, awayScore, isHome } = input;
  if (homeScore == null || awayScore == null) {
    return { over25: null, btts: null, result: null };
  }
  const total = homeScore + awayScore;
  const gf = isHome ? homeScore : awayScore;
  const ga = isHome ? awayScore : homeScore;
  return {
    over25: total > 2.5 ? "Ü" : "A",
    btts: homeScore > 0 && awayScore > 0 ? "Var" : "Yok",
    result: gf > ga ? "G" : gf < ga ? "M" : "B",
  };
}

/**
 * Load member team hub from Neon only.
 */
export async function loadTeamHub(
  teamId: number,
  options: { matchLimit?: number } = {},
): Promise<TeamHubData | null> {
  const matchLimit = options.matchLimit ?? 40;

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: {
      country: { select: { name: true } },
      coaches: {
        where: { endDate: null },
        orderBy: { startDate: "desc" },
        take: 1,
        select: { name: true },
      },
    },
  });
  if (!team) return null;

  const standingRow = await prisma.leagueStanding.findFirst({
    where: {
      teamId,
      season: { year: ACTIVE_SEASON_YEAR },
    },
    orderBy: [{ seasonId: "desc" }, { rank: "asc" }],
    include: {
      season: {
        include: { league: { select: { name: true } } },
      },
    },
  });

  const matches = await prisma.match.findMany({
    where: {
      OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
      season: { year: ACTIVE_SEASON_YEAR },
    },
    orderBy: { kickoffAt: "desc" },
    take: matchLimit,
    include: {
      homeTeam: { select: { id: true, name: true, logoUrl: true } },
      awayTeam: { select: { id: true, name: true, logoUrl: true } },
      season: { include: { league: { select: { name: true } } } },
    },
  });

  const matchRows: TeamHubMatchRow[] = matches.map((m) => {
    const isHome = m.homeTeamId === teamId;
    const opponent = isHome ? m.awayTeam : m.homeTeam;
    const flags = deriveMarketFlags({
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      isHome,
    });
    return {
      id: m.id,
      kickoffAt: m.kickoffAt.toISOString(),
      status: m.status,
      round: m.round,
      leagueName: m.season.league.name,
      isHome,
      opponentId: opponent.id,
      opponentName: opponent.name,
      opponentLogoUrl: opponent.logoUrl,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      halfTimeHomeScore: m.halfTimeHomeScore,
      halfTimeAwayScore: m.halfTimeAwayScore,
      iy: formatHt(m.halfTimeHomeScore, m.halfTimeAwayScore),
      over25: flags.over25,
      btts: flags.btts,
      result: flags.result,
    };
  });

  const finishedChrono = [...matches]
    .filter(
      (m) =>
        m.status === "FINISHED" &&
        m.homeScore != null &&
        m.awayScore != null,
    )
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());

  const samples: TeamMatchSample[] = [];
  for (const m of finishedChrono) {
    const isHome = m.homeTeamId === teamId;
    const [sample] = samplesFromScores([
      {
        kickoffAt: m.kickoffAt,
        gf: isHome ? m.homeScore! : m.awayScore!,
        ga: isHome ? m.awayScore! : m.homeScore!,
        venue: isHome ? "home" : "away",
        opponentId: isHome ? m.awayTeamId : m.homeTeamId,
        htGf: isHome ? m.halfTimeHomeScore : m.halfTimeAwayScore,
        htGa: isHome ? m.halfTimeAwayScore : m.halfTimeHomeScore,
      },
    ]);
    if (sample) samples.push(sample);
  }

  const streak = buildTeamStreakFacts({
    homeTeam: team.name,
    awayTeam: "—",
    homeTeamId: team.id,
    awayTeamId: -1,
    homeSamples: samples,
    awaySamples: [],
    maxFacts: 6,
  });

  return {
    profile: {
      id: team.id,
      apiId: team.apiId,
      name: team.name,
      shortName: team.shortName,
      logoUrl: team.logoUrl,
      founded: team.founded,
      countryName: team.country?.name ?? null,
      venueName: team.venueName,
      venueCity: team.venueCity,
      venueCapacity: team.venueCapacity,
      venueSurface: team.venueSurface,
      venueImageUrl: team.venueImageUrl,
      coachName: team.coaches[0]?.name ?? null,
    },
    standing: standingRow
      ? {
          rank: standingRow.rank,
          played: standingRow.played,
          won: standingRow.won,
          drawn: standingRow.drawn,
          lost: standingRow.lost,
          goalsFor: standingRow.goalsFor,
          goalsAgainst: standingRow.goalsAgainst,
          goalDiff: standingRow.goalDiff,
          points: standingRow.points,
          form: standingRow.form,
          groupName: standingRow.groupName,
          leagueName: standingRow.season.league.name,
          seasonYear: standingRow.season.year,
        }
      : null,
    matches: matchRows,
    streakFacts: streak.facts,
  };
}
