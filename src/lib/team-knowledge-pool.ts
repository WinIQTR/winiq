/**
 * Neon-backed team knowledge pool loader.
 * Aggregates form windows, MatchTeamStatistic averages, H2H vs opponent,
 * and odds-band historical W% when bookmaker history exists.
 */

import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";
import {
  buildFormWindow,
  buildH2hSummary,
  buildOddsBandPerformance,
  buildStatAverages,
  compareKnowledgePools,
  pickPoolStreakSummary,
  resolveOddsContext,
  TEAM_KNOWLEDGE_POOL_VERSION,
  type KnowledgePoolFormWindow,
  type KnowledgePoolH2hSummary,
  type KnowledgePoolOddsContext,
  type KnowledgePoolStatAverages,
} from "@/lib/team-knowledge-pool-shared";
import {
  buildTeamStreakFacts,
  samplesFromScores,
  type StreakFact,
  type TeamMatchSample,
} from "@/lib/team-streak-facts-shared";

export { TEAM_KNOWLEDGE_POOL_VERSION };

export type TeamKnowledgePool = {
  teamId: number;
  teamName: string;
  formL5: KnowledgePoolFormWindow;
  formL10: KnowledgePoolFormWindow;
  stats: KnowledgePoolStatAverages;
  streakFacts: StreakFact[];
  h2hVsOpponent: KnowledgePoolH2hSummary | null;
  opponentId: number | null;
  opponentName: string | null;
  odds: KnowledgePoolOddsContext;
  gaps: string[];
};

export type MatchKnowledgePoolCompare = {
  home: TeamKnowledgePool;
  away: TeamKnowledgePool;
  unit: number | null;
  note: string;
  deltas: ReturnType<typeof compareKnowledgePools>["deltas"];
};

function toSamples(
  matches: Array<{
    kickoffAt: Date;
    homeTeamId: number;
    awayTeamId: number;
    homeScore: number | null;
    awayScore: number | null;
    halfTimeHomeScore: number | null;
    halfTimeAwayScore: number | null;
  }>,
  teamId: number,
): TeamMatchSample[] {
  return samplesFromScores(
    matches
      .filter((m) => m.homeScore != null && m.awayScore != null)
      .map((m) => {
        const isHome = m.homeTeamId === teamId;
        const gf = isHome ? m.homeScore! : m.awayScore!;
        const ga = isHome ? m.awayScore! : m.homeScore!;
        const htGf = isHome ? m.halfTimeHomeScore : m.halfTimeAwayScore;
        const htGa = isHome ? m.halfTimeAwayScore : m.halfTimeHomeScore;
        return {
          kickoffAt: m.kickoffAt,
          gf,
          ga,
          venue: (isHome ? "home" : "away") as "home" | "away",
          opponentId: isHome ? m.awayTeamId : m.homeTeamId,
          htGf,
          htGa,
        };
      }),
  );
}

async function loadTeamOddsBandRows(teamId: number): Promise<
  Array<{ decimalOdds: number; won: boolean }>
> {
  const finished = await prisma.match.findMany({
    where: {
      status: "FINISHED",
      OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
      homeScore: { not: null },
      awayScore: { not: null },
    },
    orderBy: { kickoffAt: "desc" },
    take: 80,
    select: {
      id: true,
      homeTeamId: true,
      awayTeamId: true,
      homeScore: true,
      awayScore: true,
      oddsSnapshots: {
        orderBy: { sourceUpdatedAt: "desc" },
        take: 6,
        select: {
          markets: {
            where: { marketFamily: "MATCH_RESULT" },
            select: {
              selections: {
                select: {
                  selectionName: true,
                  decimalOdds: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const rows: Array<{ decimalOdds: number; won: boolean }> = [];
  for (const match of finished) {
    const isHome = match.homeTeamId === teamId;
    const selectionName = isHome ? "HOME" : "AWAY";
    let odd: number | null = null;
    for (const snap of match.oddsSnapshots) {
      for (const market of snap.markets) {
        for (const sel of market.selections) {
          if (sel.selectionName === selectionName && sel.decimalOdds > 1) {
            odd = sel.decimalOdds;
            break;
          }
        }
        if (odd != null) break;
      }
      if (odd != null) break;
    }
    if (odd == null) continue;
    const gf = isHome ? match.homeScore! : match.awayScore!;
    const ga = isHome ? match.awayScore! : match.homeScore!;
    rows.push({ decimalOdds: odd, won: gf > ga });
  }
  return rows;
}

async function loadCurrentSideOdds(
  matchId: number | null | undefined,
  teamId: number,
  homeTeamId: number,
): Promise<number | null> {
  if (!matchId) return null;
  const snapshots = await prisma.oddsSnapshot.findMany({
    where: { matchId },
    orderBy: { sourceUpdatedAt: "desc" },
    take: 8,
    select: {
      markets: {
        where: { marketFamily: "MATCH_RESULT" },
        select: {
          selections: {
            select: { selectionName: true, decimalOdds: true },
          },
        },
      },
    },
  });
  const want = teamId === homeTeamId ? "HOME" : "AWAY";
  for (const snap of snapshots) {
    for (const market of snap.markets) {
      for (const sel of market.selections) {
        if (sel.selectionName === want && sel.decimalOdds > 1) {
          return sel.decimalOdds;
        }
      }
    }
  }
  return null;
}

export async function loadTeamKnowledgePool(options: {
  teamId: number;
  opponentId?: number | null;
  matchId?: number | null;
  homeTeamId?: number | null;
}): Promise<TeamKnowledgePool | null> {
  const team = await prisma.team.findUnique({
    where: { id: options.teamId },
    select: { id: true, name: true },
  });
  if (!team) return null;

  const gaps: string[] = [];

  const matches = await prisma.match.findMany({
    where: {
      status: "FINISHED",
      OR: [{ homeTeamId: team.id }, { awayTeamId: team.id }],
      homeScore: { not: null },
      awayScore: { not: null },
    },
    orderBy: { kickoffAt: "asc" },
    take: 40,
    select: {
      id: true,
      kickoffAt: true,
      homeTeamId: true,
      awayTeamId: true,
      homeScore: true,
      awayScore: true,
      halfTimeHomeScore: true,
      halfTimeAwayScore: true,
    },
  });

  const samples = toSamples(matches, team.id);
  const formL5 = buildFormWindow(samples, 5);
  const formL10 = buildFormWindow(samples, 10);

  const recentIds = matches.slice(-20).map((m) => m.id);
  const teamStats = recentIds.length
    ? await prisma.matchTeamStatistic.findMany({
        where: { matchId: { in: recentIds }, teamId: team.id },
        select: {
          possession: true,
          shots: true,
          shotsOnTarget: true,
          corners: true,
          fouls: true,
          yellowCards: true,
          redCards: true,
          expectedGoals: true,
          matchId: true,
        },
      })
    : [];

  const perfAgg =
    recentIds.length > 0
      ? await prisma.playerMatchPerformance.groupBy({
          by: ["matchId"],
          where: { matchId: { in: recentIds }, teamId: team.id },
          _sum: { passes: true, duelsWon: true, saves: true },
        })
      : [];
  const perfByMatch = new Map(
    perfAgg.map((row) => [
      row.matchId,
      {
        passes: row._sum.passes ?? null,
        duelsWon: row._sum.duelsWon ?? null,
        saves: row._sum.saves ?? null,
      },
    ]),
  );

  const stats = buildStatAverages(
    teamStats.map((row) => ({
      ...row,
      ...(perfByMatch.get(row.matchId) ?? {}),
    })),
  );
  if (stats.sampleSize === 0) {
    gaps.push("No MatchTeamStatistic rows for recent finished matches.");
  }
  if (stats.avgPasses == null) {
    gaps.push("Team pass totals need PlayerMatchPerformance rows.");
  }

  const streakBundle = buildTeamStreakFacts({
    homeTeam: team.name,
    awayTeam: "—",
    homeTeamId: team.id,
    awayTeamId: options.opponentId ?? -1,
    homeSamples: samples,
    awaySamples: [],
    maxFacts: 6,
  });
  const streakFacts = pickPoolStreakSummary(streakBundle.facts, 5);

  let h2hVsOpponent: KnowledgePoolH2hSummary | null = null;
  let opponentName: string | null = null;
  if (options.opponentId) {
    const opponent = await prisma.team.findUnique({
      where: { id: options.opponentId },
      select: { id: true, name: true },
    });
    opponentName = opponent?.name ?? null;
    const meetings = await prisma.match.findMany({
      where: {
        status: "FINISHED",
        homeScore: { not: null },
        awayScore: { not: null },
        OR: [
          { homeTeamId: team.id, awayTeamId: options.opponentId },
          { homeTeamId: options.opponentId, awayTeamId: team.id },
        ],
      },
      orderBy: { kickoffAt: "desc" },
      take: 12,
      select: {
        homeTeamId: true,
        homeScore: true,
        awayScore: true,
      },
    });
    h2hVsOpponent = buildH2hSummary(
      meetings.map((m) => {
        const isHome = m.homeTeamId === team.id;
        return {
          teamGf: isHome ? m.homeScore! : m.awayScore!,
          teamGa: isHome ? m.awayScore! : m.homeScore!,
        };
      }),
    );
    if (h2hVsOpponent.sampleSize === 0) {
      gaps.push("No finished H2H meetings vs opponent in Neon.");
    }
  }

  const bandRows = buildOddsBandPerformance(await loadTeamOddsBandRows(team.id));
  const currentOdds = await loadCurrentSideOdds(
    options.matchId,
    team.id,
    options.homeTeamId ?? team.id,
  );
  const odds = resolveOddsContext({ currentOdds, bandRows });
  if (odds.bands.every((b) => b.sampleSize === 0)) {
    gaps.push("No bookmaker MATCH_RESULT history for odds-band W%.");
  }

  gaps.push("TV/broadcast not in Neon Match schema.");
  gaps.push("Heatmap / shot coordinates not stored in Neon.");

  return {
    teamId: team.id,
    teamName: team.name,
    formL5,
    formL10,
    stats,
    streakFacts,
    h2hVsOpponent,
    opponentId: options.opponentId ?? null,
    opponentName,
    odds,
    gaps,
  };
}

async function loadMatchKnowledgePoolCompareUncached(options: {
  matchId: number;
  homeTeamId: number;
  awayTeamId: number;
}): Promise<MatchKnowledgePoolCompare | null> {
  const [home, away] = await Promise.all([
    loadTeamKnowledgePool({
      teamId: options.homeTeamId,
      opponentId: options.awayTeamId,
      matchId: options.matchId,
      homeTeamId: options.homeTeamId,
    }),
    loadTeamKnowledgePool({
      teamId: options.awayTeamId,
      opponentId: options.homeTeamId,
      matchId: options.matchId,
      homeTeamId: options.homeTeamId,
    }),
  ]);
  if (!home || !away) return null;

  const compared = compareKnowledgePools({
    homeForm: home.formL10,
    awayForm: away.formL10,
    homeStats: home.stats,
    awayStats: away.stats,
    homeH2h: home.h2hVsOpponent,
    awayH2h: away.h2hVsOpponent,
  });

  return {
    home,
    away,
    unit: compared.unit,
    note: compared.note,
    deltas: compared.deltas,
  };
}

const loadCachedMatchKnowledgePoolCompare = unstable_cache(
  async (matchId: number, homeTeamId: number, awayTeamId: number) =>
    loadMatchKnowledgePoolCompareUncached({ matchId, homeTeamId, awayTeamId }),
  ["match-knowledge-pool-compare-v1"],
  { revalidate: 90 },
);

/** Shared across match detail + compare SSR for the same fixture. */
export async function loadMatchKnowledgePoolCompare(options: {
  matchId: number;
  homeTeamId: number;
  awayTeamId: number;
}): Promise<MatchKnowledgePoolCompare | null> {
  return loadCachedMatchKnowledgePoolCompare(
    options.matchId,
    options.homeTeamId,
    options.awayTeamId,
  );
}
