import { prisma } from "@/lib/prisma";

import { resolveScoresWindow } from "./istanbul-window";
import { buildScoresBoard } from "./build-board";
import type {
  ScoresBoardModel,
  ScoresDateRange,
  ScoresMatchRow,
  ScoresSlateFilter,
} from "./types";

/**
 * Load scores slate from Neon Match rows already in the system.
 * Reuses whatever LIVE/FT the existing poller wrote — does not call API-Football.
 */
export async function loadNeonScoresBoard(options: {
  range: ScoresDateRange;
  slate: ScoresSlateFilter;
  now?: Date;
  leagueApiId?: number | null;
}): Promise<ScoresBoardModel> {
  const now = options.now ?? new Date();
  const window = resolveScoresWindow(options.range, now);

  const rows = await prisma.match.findMany({
    where: {
      kickoffAt: {
        gte: window.from,
        lt: window.toExclusive,
      },
      ...(options.leagueApiId != null
        ? { season: { league: { apiId: options.leagueApiId } } }
        : {}),
    },
    orderBy: [{ kickoffAt: "asc" }, { id: "asc" }],
    take: 500,
    select: {
      id: true,
      kickoffAt: true,
      status: true,
      statusShort: true,
      homeScore: true,
      awayScore: true,
      round: true,
      homeTeam: { select: { name: true, logoUrl: true } },
      awayTeam: { select: { name: true, logoUrl: true } },
      season: {
        select: {
          league: { select: { name: true, apiId: true } },
        },
      },
    },
  });

  // Also surface LIVE matches that may have kicked off yesterday but are still LIVE
  // when the user is on "today" + live slate — still Neon-only, no API.
  let liveExtras: typeof rows = [];
  if (options.range === "today" && options.slate === "live") {
    liveExtras = await prisma.match.findMany({
      where: {
        status: "LIVE",
        id: { notIn: rows.map((r) => r.id) },
        ...(options.leagueApiId != null
          ? { season: { league: { apiId: options.leagueApiId } } }
          : {}),
      },
      orderBy: [{ kickoffAt: "asc" }, { id: "asc" }],
      take: 100,
      select: {
        id: true,
        kickoffAt: true,
        status: true,
        statusShort: true,
        homeScore: true,
        awayScore: true,
        round: true,
        homeTeam: { select: { name: true, logoUrl: true } },
        awayTeam: { select: { name: true, logoUrl: true } },
        season: {
          select: {
            league: { select: { name: true, apiId: true } },
          },
        },
      },
    });
  }

  const mapped: ScoresMatchRow[] = [...rows, ...liveExtras].map((row) => ({
    matchId: row.id,
    kickoffAt: row.kickoffAt.toISOString(),
    status: row.status,
    statusShort: row.statusShort,
    homeTeam: row.homeTeam.name,
    awayTeam: row.awayTeam.name,
    homeTeamLogo: row.homeTeam.logoUrl,
    awayTeamLogo: row.awayTeam.logoUrl,
    homeScore: row.homeScore,
    awayScore: row.awayScore,
    leagueName: row.season.league.name,
    leagueApiId: row.season.league.apiId,
    round: row.round,
  }));

  return buildScoresBoard({
    rows: mapped,
    range: options.range,
    slate: options.slate,
    now,
  });
}

export function parseScoresRange(raw: string | null | undefined): ScoresDateRange {
  if (raw === "days3" || raw === "days5" || raw === "tomorrow") return raw;
  return "today";
}

export function parseScoresSlate(
  raw: string | null | undefined,
): ScoresSlateFilter {
  if (raw === "live" || raw === "scheduled" || raw === "finished") return raw;
  return "all";
}
