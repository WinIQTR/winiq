import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { resolveOddsResearchConfig } from "./config";
import type { OddsResearchBoard, OddsResearchRow } from "./types";

const SNAPSHOT_SCHEMA_VERSION = 1;

export const ODDS_RESEARCH_SNAPSHOT_PATH = join(
  process.cwd(),
  "data",
  "odds-research-snapshot.json",
);

type SerializedRow = Omit<
  OddsResearchRow,
  "kickoffAt" | "lastUpdateAt" | "quotes" | "freshness" | "oranSapmasi" | "teorikArbitraj" | "movement"
> & {
  kickoffAt: string;
  lastUpdateAt: string | null;
  oranSapmasi: OddsResearchRow["oranSapmasi"];
  teorikArbitraj: null | {
    present: boolean;
    label: OddsResearchRow["teorikArbitraj"] extends infer T
      ? T extends { label: infer L }
        ? L
        : null
      : null;
    impliedTotal: number;
    blockedReason: string | null;
    disclosure: string;
    legs: Array<{
      selectionKey: string;
      selectionName: string;
      decimalOdds: number;
      bookmakerId: number;
      bookmakerName: string;
      sourceUpdatedAt: string;
      capturedAt: string;
    }>;
  };
  movement: {
    open: null | {
      decimalOdds: number;
      at: string;
      bookmakerId: number;
      bookmakerName: string;
    };
    last: null | {
      decimalOdds: number;
      at: string;
      bookmakerId: number;
      bookmakerName: string;
    };
    preKickoffLast: null | {
      decimalOdds: number;
      at: string;
      bookmakerId: number;
      bookmakerName: string;
    };
    changePctOpenToLast: number | null;
  };
  freshness: null | {
    isFresh: boolean;
    label: "Güncel" | "Güncel değil";
    minutesUntilKickoff: number;
    sourceOddsAgeMinutes: number;
    captureAgeMinutes: number;
    allowedSourceOddsAgeMinutes: number;
  };
  quoteCount: number;
};

type OddsResearchSnapshotFile = {
  schemaVersion: typeof SNAPSHOT_SCHEMA_VERSION;
  generatedAt: string;
  config: OddsResearchBoard["config"];
  coverageNotes: string[];
  rows: SerializedRow[];
};

function serializeMovementPoint(
  point: OddsResearchRow["movement"]["open"],
): SerializedRow["movement"]["open"] {
  if (!point) return null;
  return {
    decimalOdds: point.decimalOdds,
    at: point.at.toISOString(),
    bookmakerId: point.bookmakerId,
    bookmakerName: point.bookmakerName,
  };
}

function serializeRow(row: OddsResearchRow): SerializedRow {
  return {
    matchId: row.matchId,
    leagueName: row.leagueName,
    leagueApiId: row.leagueApiId,
    homeTeam: row.homeTeam,
    awayTeam: row.awayTeam,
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
    oranSapmasi: row.oranSapmasi,
    teorikArbitraj: row.teorikArbitraj
      ? {
          present: row.teorikArbitraj.present,
          label: row.teorikArbitraj.label,
          impliedTotal: row.teorikArbitraj.impliedTotal,
          blockedReason: row.teorikArbitraj.blockedReason,
          disclosure: row.teorikArbitraj.disclosure,
          legs: row.teorikArbitraj.legs.map((leg) => ({
            selectionKey: leg.selectionKey,
            selectionName: leg.selectionName,
            decimalOdds: leg.decimalOdds,
            bookmakerId: leg.bookmakerId,
            bookmakerName: leg.bookmakerName,
            sourceUpdatedAt: leg.sourceUpdatedAt.toISOString(),
            capturedAt: leg.capturedAt.toISOString(),
          })),
        }
      : null,
    movement: {
      open: serializeMovementPoint(row.movement.open),
      last: serializeMovementPoint(row.movement.last),
      preKickoffLast: serializeMovementPoint(row.movement.preKickoffLast),
      changePctOpenToLast: row.movement.changePctOpenToLast,
    },
    lastUpdateAt: row.lastUpdateAt?.toISOString() ?? null,
    freshness: row.freshness,
    status: row.status,
    statusMessage: row.statusMessage,
    quoteCount: row.quotes.length,
  };
}

function reviveMovementPoint(
  point: SerializedRow["movement"]["open"],
): OddsResearchRow["movement"]["open"] {
  if (!point) return null;
  return {
    ...point,
    at: new Date(point.at),
  };
}

function deserializeRow(row: SerializedRow): OddsResearchRow {
  return {
    matchId: row.matchId,
    leagueName: row.leagueName,
    leagueApiId: row.leagueApiId,
    homeTeam: row.homeTeam,
    awayTeam: row.awayTeam,
    kickoffAt: new Date(row.kickoffAt),
    marketKey: row.marketKey,
    marketName: row.marketName,
    selectionKey: row.selectionKey,
    selectionName: row.selectionName,
    line: row.line,
    bestOdds: row.bestOdds,
    bestBookmakerName: row.bestBookmakerName,
    bestBookmakerApiId: row.bestBookmakerApiId ?? null,
    marketMedian: row.marketMedian,
    bestVsMedianPct: row.bestVsMedianPct,
    bookmakerCount: row.bookmakerCount,
    oranSapmasi: row.oranSapmasi,
    teorikArbitraj: row.teorikArbitraj
      ? {
          present: row.teorikArbitraj.present,
          label: row.teorikArbitraj.label,
          impliedTotal: row.teorikArbitraj.impliedTotal,
          blockedReason: row.teorikArbitraj.blockedReason,
          disclosure: row.teorikArbitraj.disclosure,
          legs: row.teorikArbitraj.legs.map((leg) => ({
            ...leg,
            sourceUpdatedAt: new Date(leg.sourceUpdatedAt),
            capturedAt: new Date(leg.capturedAt),
          })),
        }
      : null,
    movement: {
      open: reviveMovementPoint(row.movement.open),
      last: reviveMovementPoint(row.movement.last),
      preKickoffLast: reviveMovementPoint(row.movement.preKickoffLast),
      changePctOpenToLast: row.movement.changePctOpenToLast,
    },
    lastUpdateAt: row.lastUpdateAt ? new Date(row.lastUpdateAt) : null,
    freshness: row.freshness,
    status: row.status,
    statusMessage: row.statusMessage,
    quotes: [],
  };
}

export async function writeOddsResearchSnapshot(
  board: OddsResearchBoard,
  path = ODDS_RESEARCH_SNAPSHOT_PATH,
): Promise<void> {
  const payload: OddsResearchSnapshotFile = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    generatedAt: board.generatedAt.toISOString(),
    config: board.config,
    coverageNotes: board.coverageNotes,
    rows: board.rows.map(serializeRow),
  };

  await mkdir(dirname(path), { recursive: true });
  const tempPath = `${path}.${process.pid}.tmp`;
  await writeFile(tempPath, JSON.stringify(payload, null, 2), "utf8");
  await rename(tempPath, path);
}

export async function readOddsResearchSnapshot(
  path = ODDS_RESEARCH_SNAPSHOT_PATH,
): Promise<OddsResearchBoard | null> {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as OddsResearchSnapshotFile;
    if (parsed.schemaVersion !== SNAPSHOT_SCHEMA_VERSION) return null;
    return {
      generatedAt: new Date(parsed.generatedAt),
      // Fill newer fields (e.g. dontMissThresholdPct) on older snapshot files.
      config: resolveOddsResearchConfig(parsed.config ?? {}),
      coverageNotes: parsed.coverageNotes,
      rows: parsed.rows.map(deserializeRow),
    };
  } catch {
    return null;
  }
}
