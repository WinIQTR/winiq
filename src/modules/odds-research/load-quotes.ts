import { prisma } from "@/lib/prisma";

import type { OddsQuote } from "./types";

/**
 * Load stored odds quotes from Prisma (API-Football ingest).
 * No live /odds fan-out — UI must use this cached path.
 */
export async function loadStoredOddsQuotes(options: {
  matchIds?: number[];
  fromKickoff?: Date;
  toKickoff?: Date;
  marketKeys?: string[];
  latestSnapshotOnly?: boolean;
}): Promise<OddsQuote[]> {
  const latestOnly = options.latestSnapshotOnly !== false;

  const snapshots = await prisma.oddsSnapshot.findMany({
    where: {
      ...(options.matchIds?.length
        ? { matchId: { in: options.matchIds } }
        : {}),
      match: {
        ...(options.fromKickoff || options.toKickoff
          ? {
              kickoffAt: {
                ...(options.fromKickoff ? { gte: options.fromKickoff } : {}),
                ...(options.toKickoff ? { lte: options.toKickoff } : {}),
              },
            }
          : {}),
      },
    },
    orderBy: [{ matchId: "asc" }, { bookmakerId: "asc" }, { sourceUpdatedAt: "desc" }],
    select: {
      matchId: true,
      bookmakerId: true,
      source: true,
      sourceUpdatedAt: true,
      capturedAt: true,
      bookmaker: {
        select: {
          id: true,
          apiId: true,
          name: true,
        },
      },
      markets: {
        where: options.marketKeys?.length
          ? { marketKey: { in: options.marketKeys } }
          : undefined,
        select: {
          marketKey: true,
          marketName: true,
          selections: {
            select: {
              selectionKey: true,
              selectionName: true,
              decimalOdds: true,
              line: true,
            },
          },
        },
      },
    },
  });

  const seenLatest = new Set<string>();
  const quotes: OddsQuote[] = [];

  for (const snapshot of snapshots) {
    const latestKey = `${snapshot.matchId}|${snapshot.bookmakerId}`;
    if (latestOnly) {
      if (seenLatest.has(latestKey)) continue;
      seenLatest.add(latestKey);
    }

    for (const market of snapshot.markets) {
      for (const selection of market.selections) {
        if (!(selection.decimalOdds > 1)) continue;
        quotes.push({
          matchId: snapshot.matchId,
          marketKey: market.marketKey,
          marketName: market.marketName,
          selectionKey: selection.selectionKey,
          selectionName: selection.selectionName,
          line: selection.line,
          bookmakerId: snapshot.bookmaker.id,
          bookmakerName: snapshot.bookmaker.name,
          bookmakerApiId: snapshot.bookmaker.apiId,
          decimalOdds: selection.decimalOdds,
          source: snapshot.source,
          sourceUpdatedAt: snapshot.sourceUpdatedAt,
          capturedAt: snapshot.capturedAt,
        });
      }
    }
  }

  return quotes;
}

export async function loadMatchMetaForResearch(matchIds: number[]): Promise<
  Map<
    number,
    {
      matchId: number;
      leagueName: string;
      leagueApiId: number;
      homeTeam: string;
      awayTeam: string;
      kickoffAt: Date;
    }
  >
> {
  const result = new Map();
  if (!matchIds.length) return result;

  const matches = await prisma.match.findMany({
    where: { id: { in: matchIds } },
    select: {
      id: true,
      kickoffAt: true,
      homeTeam: { select: { name: true } },
      awayTeam: { select: { name: true } },
      season: {
        select: {
          league: {
            select: {
              name: true,
              apiId: true,
            },
          },
        },
      },
    },
  });

  for (const match of matches) {
    result.set(match.id, {
      matchId: match.id,
      leagueName: match.season.league.name,
      leagueApiId: match.season.league.apiId,
      homeTeam: match.homeTeam.name,
      awayTeam: match.awayTeam.name,
      kickoffAt: match.kickoffAt,
    });
  }

  return result;
}
