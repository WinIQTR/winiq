import { prisma } from "@/lib/prisma";

const NEW_COACH_DAYS = 45;
const RECENT_TRANSFER_DAYS = 60;

export type TeamSquadSignal = {
  teamId: number;
  teamName: string;
  coachName: string | null;
  coachStartDate: Date | null;
  isNewCoach: boolean;
  recentIns: Array<{
    playerId: number | null;
    playerName: string;
    transferDate: Date;
    fromTeamName: string | null;
  }>;
  recentOuts: Array<{
    playerId: number | null;
    playerName: string;
    transferDate: Date;
    toTeamName: string | null;
  }>;
};

export type SquadSignalTip = {
  /** EN dictionary source string with placeholders. */
  source: string;
  values: Record<string, string>;
};

export type MatchSquadSignals = {
  home: TeamSquadSignal | null;
  away: TeamSquadSignal | null;
  tips: SquadSignalTip[];
};

function daysSince(date: Date | null | undefined, now: Date): number | null {
  if (!date) return null;
  return Math.floor((now.getTime() - date.getTime()) / (24 * 60 * 60 * 1000));
}

async function loadTeamSignal(
  teamId: number,
  teamName: string,
  now: Date,
): Promise<TeamSquadSignal> {
  const transferCut = new Date(now.getTime() - RECENT_TRANSFER_DAYS * 24 * 60 * 60 * 1000);

  const [coach, transfers] = await Promise.all([
    prisma.teamCoach.findFirst({
      where: { teamId, endDate: null },
      orderBy: [{ startDate: "desc" }, { sourceUpdatedAt: "desc" }],
      select: { name: true, startDate: true },
    }),
    prisma.teamTransfer.findMany({
      where: {
        teamId,
        transferDate: { gte: transferCut },
      },
      orderBy: { transferDate: "desc" },
      take: 8,
      select: {
        playerId: true,
        playerName: true,
        direction: true,
        transferDate: true,
        fromTeamName: true,
        toTeamName: true,
      },
    }),
  ]);

  // Fallback: if no open tenure, use the freshest coach row for display only.
  const displayCoach =
    coach ??
    (await prisma.teamCoach.findFirst({
      where: { teamId },
      orderBy: [{ startDate: "desc" }, { sourceUpdatedAt: "desc" }],
      select: { name: true, startDate: true },
    }));

  const startDate = coach?.startDate ?? null;
  const tenureDays = daysSince(startDate, now);
  const isNewCoach =
    Boolean(coach?.name) &&
    tenureDays != null &&
    tenureDays >= 0 &&
    tenureDays <= NEW_COACH_DAYS;

  return {
    teamId,
    teamName,
    coachName: displayCoach?.name ?? null,
    coachStartDate: displayCoach?.startDate ?? null,
    isNewCoach,
    recentIns: transfers
      .filter((row) => row.direction === "IN")
      .map((row) => ({
        playerId: row.playerId,
        playerName: row.playerName,
        transferDate: row.transferDate,
        fromTeamName: row.fromTeamName,
      })),
    recentOuts: transfers
      .filter((row) => row.direction === "OUT")
      .map((row) => ({
        playerId: row.playerId,
        playerName: row.playerName,
        transferDate: row.transferDate,
        toTeamName: row.toTeamName,
      })),
  };
}

/**
 * Coach + recent transfer signals for a fixture (Neon-backed; no live API).
 */
export async function loadMatchSquadSignals(options: {
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
}): Promise<MatchSquadSignals> {
  const now = new Date();
  const [home, away] = await Promise.all([
    loadTeamSignal(options.homeTeamId, options.homeTeamName, now),
    loadTeamSignal(options.awayTeamId, options.awayTeamName, now),
  ]);

  const tips: SquadSignalTip[] = [];
  for (const side of [home, away]) {
    if (side.isNewCoach && side.coachName) {
      tips.push({
        source:
          "{team} appointed {coach} recently — early tenure form can be unstable.",
        values: { team: side.teamName, coach: side.coachName },
      });
    }
    if (side.recentIns.length >= 2) {
      tips.push({
        source: "{team} signed {n} players in the last {days} days.",
        values: {
          team: side.teamName,
          n: String(side.recentIns.length),
          days: String(RECENT_TRANSFER_DAYS),
        },
      });
    } else if (side.recentOuts.length >= 2) {
      tips.push({
        source: "{team} lost {n} players in the last {days} days.",
        values: {
          team: side.teamName,
          n: String(side.recentOuts.length),
          days: String(RECENT_TRANSFER_DAYS),
        },
      });
    }
  }

  return { home, away, tips: tips.slice(0, 3) };
}
