import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";

import { loadSeriNotlarForMatch } from "./load";
import type { SeriNotlarReport } from "./types";
import { SERI_NOTLAR_VERSION } from "./types";

export const SERI_NOTLAR_CACHE_PATH = join(
  process.cwd(),
  "data",
  "seri-notlar-cache.json",
);

export type SeriNotlarRefreshLog = {
  generatedAt: string;
  version: string;
  processed: number;
  missing: number;
  errors: Array<{ matchId: number; message: string }>;
  matchIds: number[];
};

export type SeriNotlarCacheFile = {
  generatedAt: string;
  version: string;
  byMatchId: Record<string, SeriNotlarReport>;
  log: SeriNotlarRefreshLog;
};

async function readCache(): Promise<SeriNotlarCacheFile | null> {
  try {
    const raw = await readFile(SERI_NOTLAR_CACHE_PATH, "utf8");
    return JSON.parse(raw) as SeriNotlarCacheFile;
  } catch {
    return null;
  }
}

async function writeCache(file: SeriNotlarCacheFile): Promise<void> {
  await mkdir(dirname(SERI_NOTLAR_CACHE_PATH), { recursive: true });
  await writeFile(SERI_NOTLAR_CACHE_PATH, JSON.stringify(file, null, 2), "utf8");
}

/**
 * Incremental refresh for upcoming (+ recently finished) fixtures.
 * On error keeps last good cache entry and records the failure.
 */
export async function refreshSeriNotlarCache(options?: {
  limit?: number;
  seasonYear?: number;
  now?: Date;
}): Promise<SeriNotlarRefreshLog> {
  const now = options?.now ?? new Date();
  const seasonYear = options?.seasonYear ?? ACTIVE_SEASON_YEAR;
  const limit = options?.limit ?? 80;
  const previous = await readCache();

  const horizonStart = new Date(now.getTime() - 2 * 24 * 3_600_000);
  const horizonEnd = new Date(now.getTime() + 7 * 24 * 3_600_000);

  const matches = await prisma.match.findMany({
    where: {
      season: { year: seasonYear },
      kickoffAt: { gte: horizonStart, lte: horizonEnd },
    },
    select: { id: true },
    orderBy: { kickoffAt: "asc" },
    take: limit,
  });

  const byMatchId: Record<string, SeriNotlarReport> = {
    ...(previous?.byMatchId ?? {}),
  };
  const errors: SeriNotlarRefreshLog["errors"] = [];
  let processed = 0;
  let missing = 0;
  const matchIds: number[] = [];

  for (const match of matches) {
    matchIds.push(match.id);
    try {
      const report = await loadSeriNotlarForMatch(match.id, { seasonYear });
      if (!report) {
        missing += 1;
        continue;
      }
      byMatchId[String(match.id)] = report;
      processed += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push({ matchId: match.id, message });
      // keep previous entry if any
    }
  }

  const log: SeriNotlarRefreshLog = {
    generatedAt: now.toISOString(),
    version: SERI_NOTLAR_VERSION,
    processed,
    missing,
    errors,
    matchIds,
  };

  await writeCache({
    generatedAt: log.generatedAt,
    version: SERI_NOTLAR_VERSION,
    byMatchId,
    log,
  });

  return log;
}

export async function readSeriNotlarCacheForMatch(
  matchId: number,
): Promise<SeriNotlarReport | null> {
  const cache = await readCache();
  return cache?.byMatchId[String(matchId)] ?? null;
}

/**
 * Prefer cache on the request path (refresh jobs rebuild offline).
 * Live DB build only when cache misses — avoids season-wide finished scans on SSR.
 */
export async function loadSeriNotlarWithCache(
  matchId: number,
): Promise<{ report: SeriNotlarReport | null; fromCache: boolean }> {
  const cached = await readSeriNotlarCacheForMatch(matchId);
  if (cached) return { report: cached, fromCache: true };

  try {
    const report = await loadSeriNotlarForMatch(matchId);
    if (report) return { report, fromCache: false };
  } catch (error) {
    console.error("[seri-notlar] live load failed", matchId, error);
  }
  return { report: null, fromCache: false };
}
