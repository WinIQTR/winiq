import "dotenv/config";

import { ACTIVE_COMPETITIONS } from "../src/config/competitions";
import { importCoachesForTeams } from "../src/modules/importer/football/api-football/import-coaches";
import { importTransfersForTeams } from "../src/modules/importer/football/api-football/import-transfers";
import { prisma } from "../src/lib/prisma";
import { getApiFootballCacheStats } from "../src/lib/api-football/client";

/**
 * Quota-aware coach + recent-transfer sync for upcoming week fixtures.
 *
 * Defaults: max 16 unique teams (≈32 API calls before TTL cache hits).
 */
async function main() {
  const maxTeams = Number(process.env.SQUAD_SIGNAL_MAX_TEAMS ?? "16");
  const lookbackDays = Number(process.env.SQUAD_SIGNAL_TRANSFER_DAYS ?? "120");
  const now = new Date();
  const from = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const to = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);

  const enabledLeagueApiIds = ACTIVE_COMPETITIONS.filter((c) => c.enabled).map(
    (c) => c.apiId,
  );

  const matches = await prisma.match.findMany({
    where: {
      kickoffAt: { gte: from, lte: to },
      status: { in: ["SCHEDULED", "LIVE"] },
      season: { league: { apiId: { in: enabledLeagueApiIds } } },
    },
    select: {
      homeTeam: { select: { apiId: true, name: true } },
      awayTeam: { select: { apiId: true, name: true } },
      kickoffAt: true,
    },
    orderBy: { kickoffAt: "asc" },
    take: 80,
  });

  const teamApiIds: number[] = [];
  const seen = new Set<number>();
  for (const match of matches) {
    for (const team of [match.homeTeam, match.awayTeam]) {
      if (seen.has(team.apiId)) continue;
      seen.add(team.apiId);
      teamApiIds.push(team.apiId);
      if (teamApiIds.length >= maxTeams) break;
    }
    if (teamApiIds.length >= maxTeams) break;
  }

  const coaches = await importCoachesForTeams(teamApiIds);
  const transfers = await importTransfersForTeams(teamApiIds, { lookbackDays });
  const cache = getApiFootballCacheStats();

  const report = {
    window: { from: from.toISOString(), to: to.toISOString() },
    matchSample: matches.length,
    teamsTargeted: teamApiIds.length,
    coaches,
    transfers,
    cache,
  };

  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
