import { prisma } from "@/lib/prisma";
import {
  samplesFromScores,
  type TeamMatchSample,
} from "@/lib/team-streak-facts-shared";

export type TeamSampleMaps = {
  /** Chronological finished samples per team (oldest → newest). */
  byTeam: Map<number, TeamMatchSample[]>;
};

/**
 * One season query → per-team finished match samples with scores.
 * Prefer this over live API-Football for match cards.
 */
export async function buildTeamSampleMaps(
  seasonYear: number,
  before: Date = new Date(),
  lastN = 12,
): Promise<TeamSampleMaps> {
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
      halfTimeHomeScore: true,
      halfTimeAwayScore: true,
      kickoffAt: true,
    },
    orderBy: { kickoffAt: "asc" },
  });

  const byTeam = new Map<number, TeamMatchSample[]>();

  const push = (teamId: number, sample: TeamMatchSample) => {
    const list = byTeam.get(teamId);
    if (list) list.push(sample);
    else byTeam.set(teamId, [sample]);
  };

  for (const match of finishedMatches) {
    if (match.homeScore === null || match.awayScore === null) continue;
    const kickoffAt = match.kickoffAt;
    const [homeSample] = samplesFromScores([
      {
        kickoffAt,
        gf: match.homeScore,
        ga: match.awayScore,
        venue: "home",
        opponentId: match.awayTeamId,
        htGf: match.halfTimeHomeScore,
        htGa: match.halfTimeAwayScore,
      },
    ]);
    const [awaySample] = samplesFromScores([
      {
        kickoffAt,
        gf: match.awayScore,
        ga: match.homeScore,
        venue: "away",
        opponentId: match.homeTeamId,
        htGf: match.halfTimeAwayScore,
        htGa: match.halfTimeHomeScore,
      },
    ]);
    if (homeSample) push(match.homeTeamId, homeSample);
    if (awaySample) push(match.awayTeamId, awaySample);
  }

  for (const [teamId, list] of byTeam) {
    byTeam.set(teamId, list.slice(Math.max(0, list.length - lastN)));
  }

  return { byTeam };
}
