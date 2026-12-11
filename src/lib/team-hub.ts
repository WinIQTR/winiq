/**
 * Neon-only team hub loader (Mackolik shape, WinIQ data).
 * No per-view API-Football calls — Free plan safe.
 */

import { unstable_cache } from "next/cache";

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";
import { fineFieldsFromTeamSeasonPayload } from "@/lib/team-season-payload";
import {
  buildXiFromLineupPlayers,
  derivePlayStyle,
  deriveTeamSkill,
  isSquadStarPlayer,
  pickIdealXiFromSeason,
  teamHubPath,
  type IdealXiCandidate,
  type TeamHubPlayStyle,
  type TeamHubSkill,
  type TeamHubXiBundle,
} from "@/lib/team-hub-shared";
import {
  buildTeamStreakFacts,
  samplesFromScores,
  type StreakFact,
  type TeamMatchSample,
} from "@/lib/team-streak-facts-shared";

export { teamHubPath };
export type { TeamHubPlayStyle, TeamHubSkill, TeamHubXiBundle };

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

export type TeamHubInjury = {
  playerId: number;
  playerName: string;
  photoUrl: string | null;
  status: string;
  injuryType: string | null;
  startDate: string | null;
  expectedReturnDate: string | null;
};

export type TeamHubPerformanceField = {
  key: string;
  labelEn: string;
  value: string;
};

export type TeamHubPerformance = {
  played: number | null;
  won: number | null;
  drawn: number | null;
  lost: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  cleanSheet: number | null;
  failedToScore: number | null;
  form: string | null;
  avgPossession: number | null;
  avgShots: number | null;
  avgShotsOnTarget: number | null;
  avgCorners: number | null;
  avgXg: number | null;
  avgFouls: number | null;
  avgOffsides: number | null;
  avgYellowCards: number | null;
  avgRedCards: number | null;
  matchStatSamples: number;
  /** Squad aggregates from PlayerSeasonStatistic (Neon). */
  squadPlayerCount: number;
  squadGoals: number;
  squadAssists: number;
  squadAvgRating: number | null;
  squadMinutes: number;
  /** Fine fields from TeamSeasonApiStatistic.payloadJson when present. */
  fineFields: TeamHubPerformanceField[];
};

export type TeamHubFormPoint = {
  matchId: number;
  kickoffAt: string;
  result: "G" | "B" | "M";
  /** Team-average player rating for that match when Neon has rows. */
  avgRating: number | null;
};

/** Squad card row — Neon PlayerSeasonStatistic + player identity only. */
export type TeamHubSquadPlayer = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  position: string;
  detailedPosition: string | null;
  nationality: string | null;
  country: { name: string | null; code: string | null; flagUrl: string | null } | null;
  heightCm: number | null;
  weightKg: number | null;
  marketValue: number | null;
  marketValueCurrency: string | null;
  injured: boolean;
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  passes: number;
  passAccuracy: number | null;
  keyPasses: number;
  successfulDribbles: number;
  dribbleAttempts: number;
  duelsWon: number;
  duels: number;
  yellowCards: number;
  redCards: number;
  averageRating: number | null;
  /** ★ when rating ≥ 7.5 or G+A ≥ 10 — same rule as Pro Oyuncu Merkezi. */
  star: boolean;
};

export type TeamHubData = {
  profile: TeamHubProfile;
  standing: TeamHubStanding | null;
  matches: TeamHubMatchRow[];
  streakFacts: StreakFact[];
  xi: TeamHubXiBundle | null;
  injuries: TeamHubInjury[];
  performance: TeamHubPerformance | null;
  playStyle: TeamHubPlayStyle | null;
  skill: TeamHubSkill | null;
  formSeries: TeamHubFormPoint[];
  squad: TeamHubSquadPlayer[];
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

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

async function loadTeamHubUncached(
  teamId: number,
  matchLimit: number,
): Promise<TeamHubData | null> {
  if (!Number.isInteger(teamId) || teamId <= 0) return null;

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

  const [
    standingRow,
    matches,
    seasonStats,
    injuries,
    seasonApi,
    matchStats,
    recentLineups,
  ] = await Promise.all([
    prisma.leagueStanding.findFirst({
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
    }),
    prisma.match.findMany({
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
    }),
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
            nationality: true,
            heightCm: true,
            weightKg: true,
            marketValue: true,
            marketValueCurrency: true,
            country: { select: { name: true, code: true, flagUrl: true } },
            injuries: {
              where: { actualReturnDate: null },
              take: 1,
              select: { id: true },
            },
          },
        },
      },
    }),
    prisma.injury.findMany({
      where: { teamId, actualReturnDate: null },
      orderBy: { updatedAt: "desc" },
      take: 20,
      include: {
        player: { select: { id: true, name: true, photoUrl: true } },
      },
    }),
    prisma.teamSeasonApiStatistic.findFirst({
      where: {
        teamId,
        season: { year: ACTIVE_SEASON_YEAR },
      },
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
        shots: true,
        shotsOnTarget: true,
        possession: true,
        corners: true,
        expectedGoals: true,
        fouls: true,
        offsides: true,
        yellowCards: true,
        redCards: true,
        matchId: true,
      },
    }),
    prisma.lineup.findMany({
      where: { teamId },
      orderBy: [{ isConfirmed: "desc" }, { match: { kickoffAt: "desc" } }],
      take: 6,
      include: {
        match: { select: { id: true, kickoffAt: true, status: true } },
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
  ]);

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
    const candidates: IdealXiCandidate[] = seasonStats.map((row) => ({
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
    }));
    if (candidates.length >= 8) {
      xi = pickIdealXiFromSeason(candidates);
    }
  }

  const finishedDesc = [...finishedChrono].reverse().slice(0, 12);
  const finishedIds = finishedDesc.map((m) => m.id);
  const ratingRows =
    finishedIds.length === 0
      ? []
      : await prisma.playerMatchPerformance.findMany({
          where: {
            teamId,
            matchId: { in: finishedIds },
            rating: { not: null },
          },
          select: { matchId: true, rating: true },
        });
  const ratingsByMatch = new Map<number, number[]>();
  for (const row of ratingRows) {
    if (row.rating == null) continue;
    const list = ratingsByMatch.get(row.matchId) ?? [];
    list.push(row.rating);
    ratingsByMatch.set(row.matchId, list);
  }

  const formSeries: TeamHubFormPoint[] = finishedDesc
    .map((m) => {
      const isHome = m.homeTeamId === teamId;
      const gf = isHome ? m.homeScore! : m.awayScore!;
      const ga = isHome ? m.awayScore! : m.homeScore!;
      const result: "G" | "B" | "M" = gf > ga ? "G" : gf < ga ? "M" : "B";
      const avg = mean(ratingsByMatch.get(m.id) ?? []);
      return {
        matchId: m.id,
        kickoffAt: m.kickoffAt.toISOString(),
        result,
        avgRating: avg == null ? null : Math.round(avg * 100) / 100,
      };
    })
    .reverse();

  const possessionVals = matchStats
    .map((r) => r.possession)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const shotsVals = matchStats
    .map((r) => r.shots)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const sotVals = matchStats
    .map((r) => r.shotsOnTarget)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const cornerVals = matchStats
    .map((r) => r.corners)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const xgVals = matchStats
    .map((r) => r.expectedGoals)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const foulVals = matchStats
    .map((r) => r.fouls)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const offsideVals = matchStats
    .map((r) => r.offsides)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const yellowVals = matchStats
    .map((r) => r.yellowCards)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const redVals = matchStats
    .map((r) => r.redCards)
    .filter((v): v is number => v != null && Number.isFinite(v));

  const played =
    seasonApi?.played ?? standingRow?.played ?? finishedChrono.length;
  const goalsFor =
    seasonApi?.goalsFor ?? standingRow?.goalsFor ?? null;
  const goalsAgainst =
    seasonApi?.goalsAgainst ?? standingRow?.goalsAgainst ?? null;

  const squadGoals = seasonStats.reduce((n, row) => n + row.goals, 0);
  const squadAssists = seasonStats.reduce((n, row) => n + row.assists, 0);
  const squadMinutes = seasonStats.reduce((n, row) => n + row.minutes, 0);
  const squadRatingVals = seasonStats
    .map((row) => row.averageRating)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const fineFields = fineFieldsFromTeamSeasonPayload(seasonApi?.payloadJson);

  const performance: TeamHubPerformance | null =
    played || matchStats.length || seasonStats.length
      ? {
          played: seasonApi?.played ?? standingRow?.played ?? null,
          won: seasonApi?.wins ?? standingRow?.won ?? null,
          drawn: seasonApi?.draws ?? standingRow?.drawn ?? null,
          lost: seasonApi?.losses ?? standingRow?.lost ?? null,
          goalsFor,
          goalsAgainst,
          cleanSheet: seasonApi?.cleanSheet ?? null,
          failedToScore: seasonApi?.failedToScore ?? null,
          form: seasonApi?.form ?? standingRow?.form ?? null,
          avgPossession: mean(possessionVals),
          avgShots: mean(shotsVals),
          avgShotsOnTarget: mean(sotVals),
          avgCorners: mean(cornerVals),
          avgXg: mean(xgVals),
          avgFouls: mean(foulVals),
          avgOffsides: mean(offsideVals),
          avgYellowCards: mean(yellowVals),
          avgRedCards: mean(redVals),
          matchStatSamples: matchStats.length,
          squadPlayerCount: seasonStats.length,
          squadGoals,
          squadAssists,
          squadAvgRating: mean(squadRatingVals),
          squadMinutes,
          fineFields,
        }
      : null;

  const gfPerGame =
    goalsFor != null && played && played > 0 ? goalsFor / played : null;
  const gaPerGame =
    goalsAgainst != null && played && played > 0
      ? goalsAgainst / played
      : null;

  const playStyle =
    gfPerGame != null && gaPerGame != null
      ? derivePlayStyle({
          gfPerGame,
          gaPerGame,
          possessionAvg: mean(possessionVals),
          shotsPerGame: mean(shotsVals),
          sampleSize: Math.max(played ?? 0, matchStats.length),
        })
      : null;

  const xiRatings =
    xi?.starters
      .map((s) => s.averageRating)
      .filter((r): r is number => r != null) ?? [];
  const skill =
    deriveTeamSkill(xiRatings, "Ideal XI ratings") ??
    deriveTeamSkill(
      seasonStats
        .filter((r) => r.minutes >= 450 && r.averageRating != null)
        .map((r) => r.averageRating as number),
      "Season regulars",
    );

  const injuryRows: TeamHubInjury[] = injuries.map((row) => ({
    playerId: row.player.id,
    playerName: row.player.name,
    photoUrl: row.player.photoUrl,
    status: row.status,
    injuryType: row.injuryType,
    startDate: row.startDate?.toISOString() ?? null,
    expectedReturnDate: row.expectedReturnDate?.toISOString() ?? null,
  }));

  const squad: TeamHubSquadPlayer[] = seasonStats.map((row) => ({
    playerId: row.playerId,
    name: row.player.name,
    photoUrl: row.player.photoUrl,
    position: row.player.position,
    detailedPosition: row.player.detailedPosition,
    nationality: row.player.nationality,
    country: row.player.country
      ? {
          name: row.player.country.name,
          code: row.player.country.code,
          flagUrl: row.player.country.flagUrl,
        }
      : null,
    heightCm: row.player.heightCm,
    weightKg: row.player.weightKg,
    marketValue:
      row.player.marketValue == null ? null : Number(row.player.marketValue),
    marketValueCurrency: row.player.marketValueCurrency,
    injured: row.player.injuries.length > 0,
    appearances: row.appearances,
    starts: row.starts,
    minutes: row.minutes,
    goals: row.goals,
    assists: row.assists,
    shots: row.shots,
    shotsOnTarget: row.shotsOnTarget,
    passes: row.passes,
    passAccuracy: row.passAccuracy,
    keyPasses: row.keyPasses,
    successfulDribbles: row.successfulDribbles,
    dribbleAttempts: row.dribbleAttempts,
    duelsWon: row.duelsWon,
    duels: row.duels,
    yellowCards: row.yellowCards,
    redCards: row.redCards,
    averageRating: row.averageRating,
    star: isSquadStarPlayer({
      averageRating: row.averageRating,
      goals: row.goals,
      assists: row.assists,
    }),
  }));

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
    xi,
    injuries: injuryRows,
    performance,
    playStyle,
    skill,
    formSeries,
    squad,
  };
}

const loadCachedTeamHub = unstable_cache(
  async (teamId: number, matchLimit: number) =>
    loadTeamHubUncached(teamId, matchLimit),
  ["team-hub-v1"],
  { revalidate: 90 },
);

/**
 * Load member team hub from Neon only.
 * Short-lived cache cuts duplicate hub work on match → compare navigations.
 */
export async function loadTeamHub(
  teamId: number,
  options: { matchLimit?: number } = {},
): Promise<TeamHubData | null> {
  const matchLimit = options.matchLimit ?? 40;
  if (!Number.isInteger(teamId) || teamId <= 0) return null;
  return loadCachedTeamHub(teamId, matchLimit);
}
