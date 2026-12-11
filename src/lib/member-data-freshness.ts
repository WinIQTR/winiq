import { readFile } from "node:fs/promises";
import { join } from "node:path";

import {
  DataProviderCode,
  ExternalEntityType,
  ImportRunStatus,
} from "@/generated/prisma/client";
import {
  pickLatestIso,
  resolveMemberDataFreshness,
  type MemberDataFreshness,
} from "@/lib/member-data-freshness-shared";
import { prisma } from "@/lib/prisma";

export {
  pickLatestIso,
  resolveMemberDataFreshness,
  type MemberDataFreshness,
  type MemberDataFreshnessSource,
} from "@/lib/member-data-freshness-shared";

/** ImportRun.operation written when the member dashboard archive/refresh completes. */
export const MEMBER_FRESHNESS_OPERATION = "MEMBER_DASHBOARD_REFRESH";

/** Keep in sync with prediction-dashboard-snapshot (avoid circular import). */
const PREDICTION_DASHBOARD_SNAPSHOT_PATH = join(
  process.cwd(),
  "data",
  "production-dashboard-snapshot.json",
);

async function readSnapshotGeneratedAt(): Promise<string | null> {
  try {
    const raw = JSON.parse(
      await readFile(PREDICTION_DASHBOARD_SNAPSHOT_PATH, "utf8"),
    ) as { generatedAt?: string };
    return pickLatestIso(raw.generatedAt);
  } catch {
    return null;
  }
}

/**
 * Live member “Son güncelleme” stamp.
 * Prefers Neon (ImportRun / SmartPickHistory) so the UI can advance after a
 * desktop collection without a Netlify redeploy. Falls back to the baked
 * snapshot `generatedAt` only as an honest last resort — never Date.now().
 */
export async function loadMemberDataFreshness(): Promise<MemberDataFreshness> {
  let importRunFinishedAt: Date | null = null;
  let smartPickPublishedAt: Date | null = null;
  let smartPickSettledAt: Date | null = null;
  let smartPickUpdatedAt: Date | null = null;

  try {
    const [stamp, picks] = await Promise.all([
      prisma.importRun.findFirst({
        where: {
          operation: MEMBER_FRESHNESS_OPERATION,
          status: {
            in: [ImportRunStatus.SUCCESS, ImportRunStatus.PARTIAL],
          },
          finishedAt: { not: null },
        },
        orderBy: { finishedAt: "desc" },
        select: { finishedAt: true },
      }),
      prisma.smartPickHistory.aggregate({
        _max: {
          publishedAt: true,
          settledAt: true,
          updatedAt: true,
        },
      }),
    ]);

    importRunFinishedAt = stamp?.finishedAt ?? null;
    smartPickPublishedAt = picks._max.publishedAt ?? null;
    smartPickSettledAt = picks._max.settledAt ?? null;
    smartPickUpdatedAt = picks._max.updatedAt ?? null;
  } catch (error: unknown) {
    console.error(
      "Member data freshness: Neon lookup failed.",
      error instanceof Error ? error.message : error,
    );
  }

  const snapshotGeneratedAt = await readSnapshotGeneratedAt();

  return resolveMemberDataFreshness({
    importRunFinishedAt,
    smartPickPublishedAt,
    smartPickSettledAt,
    smartPickUpdatedAt,
    snapshotGeneratedAt,
  });
}

export async function loadMemberDataFreshnessIso(): Promise<string | null> {
  const freshness = await loadMemberDataFreshness();
  return freshness.updatedAtIso;
}

/**
 * Persist a Neon stamp when the prediction dashboard snapshot is rewritten.
 * Safe to call from archive/refresh: failures are logged and do not throw.
 */
export async function recordMemberDataFreshness(options: {
  at?: Date;
  predictions?: number;
  source?: string;
} = {}): Promise<Date | null> {
  const at = options.at ?? new Date();
  if (Number.isNaN(at.getTime())) return null;

  try {
    const dataSource = await prisma.dataSource.upsert({
      where: { code: DataProviderCode.INTERNAL },
      create: {
        code: DataProviderCode.INTERNAL,
        name: "Internal",
        isActive: true,
        priority: 1_000,
        supportsLiveData: false,
        notes: "Internal production jobs (dashboard refresh stamp).",
      },
      update: {},
      select: { id: true },
    });

    await prisma.importRun.create({
      data: {
        dataSourceId: dataSource.id,
        entityType: ExternalEntityType.MATCH,
        operation: MEMBER_FRESHNESS_OPERATION,
        status: ImportRunStatus.SUCCESS,
        recordsReceived: options.predictions ?? 0,
        recordsCreated: 0,
        recordsUpdated: options.predictions ?? 0,
        recordsSkipped: 0,
        requestCount: 0,
        startedAt: at,
        finishedAt: at,
        metadata: {
          kind: "member_dashboard_refresh",
          source: options.source ?? "saveDashboardPredictionSnapshot",
          predictions: options.predictions ?? 0,
        },
      },
    });

    return at;
  } catch (error: unknown) {
    console.error(
      "Member data freshness: failed to record Neon stamp.",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}
