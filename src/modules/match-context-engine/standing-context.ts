import { prisma } from "@/lib/prisma";

export { isMidweekKickoff } from "./schedule-flags";

export type TeamStandingContext = {
  rank: number | null;
  points: number | null;
  played: number | null;
  teamsInTable: number;
  pointsGapToLeader: number | null;
  pointsToSafety: number | null;
  titleRacePressure: number | null;
  relegationBattle: number | null;
  dataQualityScore: number;
};

export type MatchStandingContext = {
  home: TeamStandingContext;
  away: TeamStandingContext;
  homeRankDiff: number | null;
  awayRankDiff: number | null;
  homePointsDiff: number | null;
  awayPointsDiff: number | null;
};

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function emptyStanding(teamsInTable: number): TeamStandingContext {
  return {
    rank: null,
    points: null,
    played: null,
    teamsInTable,
    pointsGapToLeader: null,
    pointsToSafety: null,
    titleRacePressure: null,
    relegationBattle: null,
    dataQualityScore: 0,
  };
}

/**
 * Table stakes from cached API-Football standings (tikaml / MatchOracle idea harvest).
 * Safety line ≈ bottom 3; title zone ≈ top 3; pressure scales with points gap.
 */
export async function loadMatchStandingContext(options: {
  seasonId: number;
  homeTeamId: number;
  awayTeamId: number;
}): Promise<MatchStandingContext> {
  const rows = await prisma.leagueStanding.findMany({
    where: { seasonId: options.seasonId },
    select: {
      teamId: true,
      rank: true,
      points: true,
      played: true,
      groupName: true,
    },
    orderBy: [{ groupName: "asc" }, { rank: "asc" }],
  });

  if (rows.length === 0) {
    const empty = emptyStanding(0);
    return {
      home: empty,
      away: empty,
      homeRankDiff: null,
      awayRankDiff: null,
      homePointsDiff: null,
      awayPointsDiff: null,
    };
  }

  // Prefer the group that contains both teams; else the densest group.
  const byGroup = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byGroup.get(row.groupName) ?? [];
    list.push(row);
    byGroup.set(row.groupName, list);
  }

  let table = rows;
  for (const [, groupRows] of byGroup) {
    const ids = new Set(groupRows.map((r) => r.teamId));
    if (ids.has(options.homeTeamId) && ids.has(options.awayTeamId)) {
      table = groupRows;
      break;
    }
  }

  const teamsInTable = table.length;
  const leaderPoints = Math.max(...table.map((r) => r.points));
  const sortedByRank = [...table].sort((a, b) => a.rank - b.rank);
  const safetyRow =
    teamsInTable >= 4
      ? sortedByRank[Math.max(0, teamsInTable - 4)]
      : sortedByRank[sortedByRank.length - 1];
  const safetyPoints = safetyRow?.points ?? 0;

  function build(teamId: number): TeamStandingContext {
    const row = table.find((r) => r.teamId === teamId);
    if (!row) return emptyStanding(teamsInTable);

    const pointsGapToLeader = Math.max(0, leaderPoints - row.points);
    const pointsToSafety = Math.max(0, safetyPoints - row.points);

    const titleRacePressure =
      row.rank <= 3
        ? round(clamp(100 - pointsGapToLeader * 8, 0, 100))
        : round(clamp(40 - pointsGapToLeader * 4, 0, 40));

    const relegationBattle =
      teamsInTable >= 4 && row.rank >= teamsInTable - 2
        ? round(clamp(100 - pointsToSafety * 8, 0, 100))
        : teamsInTable >= 4 && row.rank >= teamsInTable - 5
          ? round(clamp(55 - pointsToSafety * 5, 0, 55))
          : 0;

    return {
      rank: row.rank,
      points: row.points,
      played: row.played,
      teamsInTable,
      pointsGapToLeader,
      pointsToSafety,
      titleRacePressure,
      relegationBattle,
      dataQualityScore: row.played >= 6 ? 100 : round((row.played / 6) * 100),
    };
  }

  const home = build(options.homeTeamId);
  const away = build(options.awayTeamId);

  return {
    home,
    away,
    homeRankDiff:
      home.rank !== null && away.rank !== null ? away.rank - home.rank : null,
    awayRankDiff:
      home.rank !== null && away.rank !== null ? home.rank - away.rank : null,
    homePointsDiff:
      home.points !== null && away.points !== null
        ? home.points - away.points
        : null,
    awayPointsDiff:
      home.points !== null && away.points !== null
        ? away.points - home.points
        : null,
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}
