import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type { OddsResearchBoard, OddsResearchBoardFilters, OddsResearchRow } from "./types";

export const ODDS_RESEARCH_ARCHIVE_PATH = join(
  process.cwd(),
  "data",
  "odds-research-board-archive.json",
);

const ARCHIVE_SCHEMA_VERSION = 1;
const MAX_ARCHIVE_ENTRIES = 40;

/** Compact, exportable columns — no betting/coupon fields. */
export type OddsResearchArchiveRow = {
  matchId: number;
  homeTeam: string;
  awayTeam: string;
  leagueName: string;
  kickoffAt: string;
  marketKey: string;
  marketName: string;
  selectionKey: string;
  selectionName: string;
  line: number | null;
  bestOdds: number | null;
  bestBookmakerName: string | null;
  bestBookmakerApiId?: number | null;
  marketMedian: number | null;
  bestVsMedianPct: number | null;
  bookmakerCount: number;
  oranSapmasiLabel: "oran sapması" | "piyasa karşılaştırması" | null;
  oranSapmasiPct: number | null;
  teorikArbitraj: boolean;
  status: OddsResearchRow["status"];
  statusMessage: string | null;
  lastUpdateAt: string | null;
};

export type OddsResearchArchiveEntry = {
  id: string;
  archivedAt: string;
  note: string | null;
  generatedAt: string;
  rowCount: number;
  filters: OddsResearchBoardFilters;
  rows: OddsResearchArchiveRow[];
};

type OddsResearchArchiveFile = {
  schemaVersion: typeof ARCHIVE_SCHEMA_VERSION;
  entries: OddsResearchArchiveEntry[];
};

export function toArchiveRow(row: OddsResearchRow): OddsResearchArchiveRow {
  return {
    matchId: row.matchId,
    homeTeam: row.homeTeam,
    awayTeam: row.awayTeam,
    leagueName: row.leagueName,
    kickoffAt: row.kickoffAt.toISOString(),
    marketKey: row.marketKey,
    marketName: row.marketName,
    selectionKey: row.selectionKey,
    selectionName: row.selectionName,
    line: row.line,
    bestOdds: row.bestOdds,
    bestBookmakerName: row.bestBookmakerName,
    bestBookmakerApiId: row.bestBookmakerApiId,
    marketMedian: row.marketMedian,
    bestVsMedianPct: row.bestVsMedianPct,
    bookmakerCount: row.bookmakerCount,
    oranSapmasiLabel: row.oranSapmasi?.label ?? null,
    oranSapmasiPct: row.oranSapmasi?.deviationPct ?? null,
    teorikArbitraj: Boolean(row.teorikArbitraj?.present),
    status: row.status,
    statusMessage: row.statusMessage,
    lastUpdateAt: row.lastUpdateAt?.toISOString() ?? null,
  };
}

export function buildArchiveEntry(options: {
  board: OddsResearchBoard;
  filters?: OddsResearchBoardFilters;
  note?: string | null;
  archivedAt?: Date;
}): OddsResearchArchiveEntry {
  const archivedAt = options.archivedAt ?? new Date();
  return {
    id: `ora-${archivedAt.toISOString().replace(/[:.]/g, "-")}`,
    archivedAt: archivedAt.toISOString(),
    note: options.note?.trim() || null,
    generatedAt: options.board.generatedAt.toISOString(),
    rowCount: options.board.rows.length,
    filters: options.filters ?? {},
    rows: options.board.rows.map(toArchiveRow),
  };
}

export function buildArchiveExportPayload(entry: OddsResearchArchiveEntry) {
  return {
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    kind: "odds-research-board-archive" as const,
    ...entry,
  };
}

async function readArchiveFile(
  path = ODDS_RESEARCH_ARCHIVE_PATH,
): Promise<OddsResearchArchiveFile> {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as OddsResearchArchiveFile;
    if (parsed.schemaVersion !== ARCHIVE_SCHEMA_VERSION || !Array.isArray(parsed.entries)) {
      return { schemaVersion: ARCHIVE_SCHEMA_VERSION, entries: [] };
    }
    return parsed;
  } catch {
    return { schemaVersion: ARCHIVE_SCHEMA_VERSION, entries: [] };
  }
}

export async function listOddsResearchArchives(
  path = ODDS_RESEARCH_ARCHIVE_PATH,
): Promise<OddsResearchArchiveEntry[]> {
  const file = await readArchiveFile(path);
  return file.entries;
}

export async function appendOddsResearchArchive(
  entry: OddsResearchArchiveEntry,
  path = ODDS_RESEARCH_ARCHIVE_PATH,
): Promise<{ persisted: boolean; entries: OddsResearchArchiveEntry[] }> {
  const file = await readArchiveFile(path);
  const entries = [entry, ...file.entries].slice(0, MAX_ARCHIVE_ENTRIES);
  try {
    await mkdir(dirname(path), { recursive: true });
    const tempPath = `${path}.${process.pid}.tmp`;
    await writeFile(
      tempPath,
      JSON.stringify({ schemaVersion: ARCHIVE_SCHEMA_VERSION, entries }, null, 2),
      "utf8",
    );
    await rename(tempPath, path);
    return { persisted: true, entries };
  } catch {
    // Netlify / read-only FS: still return in-memory result for download.
    return { persisted: false, entries };
  }
}
