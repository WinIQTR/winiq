import { prisma } from "@/lib/prisma";
import { multiClassBrier } from "@/modules/prediction-audit/scoring";

import {
  CLASSIC_ENGINE_ID,
  CLASSIC_ENGINE_NAME,
  CLASSIC_MODEL_VERSION,
  SIGNAL_COMPARE_MIN_SAMPLES,
  SIGNAL_ENGINE_ID,
  SIGNAL_ENGINE_NAME,
  SIGNAL_MODEL_VERSION,
} from "./constants";
import { round } from "./normalize";
import type { ClassicVsSignalCompare, EngineCompareSide } from "./types";

function isClassicVersion(modelVersion: string, modelName: string | null): boolean {
  const hay = `${modelName ?? ""} ${modelVersion}`.toLowerCase();
  if (hay.includes(SIGNAL_MODEL_VERSION) || hay.includes("winiq signal")) {
    return false;
  }
  return (
    hay.includes(CLASSIC_MODEL_VERSION) ||
    hay.includes("v1.1-20-80") ||
    hay.includes("winiq classic") ||
    (!hay.includes("signal") && modelVersion.length > 0)
  );
}

function isSignalVersion(modelVersion: string, modelName: string | null): boolean {
  const hay = `${modelName ?? ""} ${modelVersion}`.toLowerCase();
  return (
    hay.includes(SIGNAL_MODEL_VERSION) ||
    hay.includes("winiq signal") ||
    hay.includes("+signal+") ||
    modelVersion.startsWith(SIGNAL_MODEL_VERSION)
  );
}

function outcomeFromScores(
  home: number | null,
  away: number | null,
): "HOME" | "DRAW" | "AWAY" | null {
  if (home === null || away === null) return null;
  if (home > away) return "HOME";
  if (home < away) return "AWAY";
  return "DRAW";
}

function pickFromSelection(
  selection: string,
  marketKey: string,
): "HOME" | "DRAW" | "AWAY" | null {
  const key = `${marketKey} ${selection}`.toLowerCase();
  if (key.includes("home") || selection === "1" || selection === "HOME") return "HOME";
  if (key.includes("away") || selection === "2" || selection === "AWAY") return "AWAY";
  if (key.includes("draw") || selection === "X" || selection === "DRAW") return "DRAW";
  return null;
}

function softProbsFromPick(
  pick: "HOME" | "DRAW" | "AWAY",
  probability: number,
): { home: number; draw: number; away: number } {
  const p = Math.max(0.01, Math.min(0.98, probability / 100));
  const rest = (1 - p) / 2;
  if (pick === "HOME") return { home: p, draw: rest, away: rest };
  if (pick === "AWAY") return { home: rest, draw: rest, away: p };
  return { home: rest, draw: p, away: rest };
}

function emptySide(
  engineId: "classic" | "signal",
  engineName: string,
  modelVersionLabel: string,
): EngineCompareSide {
  return {
    engineId,
    engineName,
    modelVersionLabel,
    samples: 0,
    hitRate: null,
    brier: null,
    wins: 0,
    losses: 0,
  };
}

function summarizeSide(
  engineId: "classic" | "signal",
  engineName: string,
  modelVersionLabel: string,
  rows: Array<{
    selection: string;
    marketKey: string;
    probability: number;
    actualHomeScore: number | null;
    actualAwayScore: number | null;
    result: string;
  }>,
): EngineCompareSide {
  let wins = 0;
  let losses = 0;
  let brierSum = 0;
  let brierN = 0;

  for (const row of rows) {
    if (row.result === "WON") wins += 1;
    if (row.result === "LOST") losses += 1;

    const pick = pickFromSelection(row.selection, row.marketKey);
    const actual = outcomeFromScores(row.actualHomeScore, row.actualAwayScore);
    if (!pick || !actual) continue;
    const soft = softProbsFromPick(pick, row.probability);
    const resultCode = actual === "HOME" ? "1" : actual === "AWAY" ? "2" : "X";
    brierSum += multiClassBrier(soft.home, soft.draw, soft.away, resultCode);
    brierN += 1;
  }

  const decided = wins + losses;
  return {
    engineId,
    engineName,
    modelVersionLabel,
    samples: decided,
    hitRate: decided > 0 ? round((wins / decided) * 100, 2) : null,
    brier: brierN > 0 ? round(brierSum / brierN, 4) : null,
    wins,
    losses,
  };
}

/**
 * Compare settled SmartPickHistory 1X2 rows for Classic vs Signal.
 * Honest empty / thin-sample states — never invent uplift.
 */
export async function loadClassicVsSignalCompare(options?: {
  limit?: number;
  minSamples?: number;
}): Promise<ClassicVsSignalCompare> {
  const limit = options?.limit ?? 800;
  const minSamples = options?.minSamples ?? SIGNAL_COMPARE_MIN_SAMPLES;
  const generatedAt = new Date().toISOString();

  try {
    const rows = await prisma.smartPickHistory.findMany({
      where: {
        result: { in: ["WON", "LOST"] },
        category: { in: ["MATCH_RESULT", "1X2"] },
      },
      orderBy: [{ kickoffAt: "desc" }, { rank: "asc" }],
      take: limit,
      select: {
        selection: true,
        marketKey: true,
        probability: true,
        actualHomeScore: true,
        actualAwayScore: true,
        result: true,
        modelName: true,
        modelVersion: true,
        rank: true,
      },
    });

    // Prefer primary 1X2 picks (rank 1) when present.
    const primary = rows.filter((row) => {
      const key = row.marketKey.toLowerCase();
      return (
        key.includes("match_result") ||
        key === "1" ||
        key === "x" ||
        key === "2" ||
        row.marketKey.toUpperCase().includes("MATCH")
      );
    });

    const classicRows = primary.filter((row) =>
      isClassicVersion(row.modelVersion, row.modelName),
    );
    const signalRows = primary.filter((row) =>
      isSignalVersion(row.modelVersion, row.modelName),
    );

    const classic = summarizeSide(
      CLASSIC_ENGINE_ID,
      CLASSIC_ENGINE_NAME,
      CLASSIC_MODEL_VERSION,
      classicRows,
    );
    const signal = summarizeSide(
      SIGNAL_ENGINE_ID,
      SIGNAL_ENGINE_NAME,
      SIGNAL_MODEL_VERSION,
      signalRows,
    );

    const insufficientSample =
      classic.samples < minSamples || signal.samples < minSamples;

    let emptyReason: string | null = null;
    if (classic.samples === 0 && signal.samples === 0) {
      emptyReason = "Henüz sonuçlanmış Classic/Signal 1X2 kaydı yok.";
    } else if (signal.samples === 0) {
      emptyReason =
        "Signal geçmişi yok — parallel publish birikince karşılaştırma açılır.";
    } else if (insufficientSample) {
      emptyReason = `Yetersiz örnek (Classic ${classic.samples}, Signal ${signal.samples}; min ${minSamples}).`;
    }

    const hitRateDeltaPp =
      !insufficientSample &&
      classic.hitRate !== null &&
      signal.hitRate !== null
        ? round(signal.hitRate - classic.hitRate, 2)
        : null;

    const brierDelta =
      !insufficientSample && classic.brier !== null && signal.brier !== null
        ? round(signal.brier - classic.brier, 4)
        : null;

    return {
      classic,
      signal,
      hitRateDeltaPp,
      brierDelta,
      insufficientSample,
      minSamplesRequired: minSamples,
      emptyReason,
      generatedAt,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return {
      classic: emptySide(CLASSIC_ENGINE_ID, CLASSIC_ENGINE_NAME, CLASSIC_MODEL_VERSION),
      signal: emptySide(SIGNAL_ENGINE_ID, SIGNAL_ENGINE_NAME, SIGNAL_MODEL_VERSION),
      hitRateDeltaPp: null,
      brierDelta: null,
      insufficientSample: true,
      minSamplesRequired: minSamples,
      emptyReason: `Karşılaştırma okunamadı: ${message}`,
      generatedAt,
    };
  }
}
