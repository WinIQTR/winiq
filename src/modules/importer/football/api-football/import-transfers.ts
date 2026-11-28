import { apiFootballRequest } from "@/lib/api-football/client";
import { prisma } from "@/lib/prisma";
import type { TransferDirection } from "@/generated/prisma/enums";

type TransferTeam = {
  id?: number | null;
  name?: string | null;
};

type TransferEvent = {
  date?: string | null;
  type?: string | null;
  teams?: {
    in?: TransferTeam | null;
    out?: TransferTeam | null;
  } | null;
};

type TransferPlayerBlock = {
  player?: {
    id?: number | null;
    name?: string | null;
  } | null;
  update?: string | null;
  transfers?: TransferEvent[] | null;
};

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type ImportTransfersResult = {
  teamApiId: number;
  rowsReceived: number;
  upserted: number;
  skippedOld: number;
  skipped: number;
};

/**
 * Pulls /transfers?team=… and keeps only moves inside the lookback window.
 */
export async function importTransfersForTeam(
  teamApiId: number,
  options?: { lookbackDays?: number },
): Promise<ImportTransfersResult> {
  if (!Number.isInteger(teamApiId) || teamApiId <= 0) {
    throw new Error("Geçerli bir takım API ID değeri girilmelidir.");
  }

  const lookbackDays = options?.lookbackDays ?? 120;
  const cutoff = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);

  const team = await prisma.team.findUnique({
    where: { apiId: teamApiId },
    select: { id: true },
  });
  if (!team) {
    throw new Error(`${teamApiId} API ID değerine sahip takım bulunamadı.`);
  }

  const data = await apiFootballRequest<TransferPlayerBlock[]>("transfers", {
    team: teamApiId,
  });

  const blocks = data.response ?? [];
  let upserted = 0;
  let skippedOld = 0;
  let skipped = 0;
  const now = new Date();

  for (const block of blocks) {
    const playerApiId = block.player?.id ?? null;
    const playerName = (block.player?.name ?? "").trim();
    if (!playerName) {
      skipped += 1;
      continue;
    }

    const player =
      playerApiId != null
        ? await prisma.player.findUnique({
            where: { apiId: playerApiId },
            select: { id: true },
          })
        : null;

    const events = Array.isArray(block.transfers) ? block.transfers : [];
    for (const event of events) {
      const transferDate = parseDate(event.date);
      if (!transferDate || transferDate < cutoff) {
        skippedOld += 1;
        continue;
      }

      const inId = event.teams?.in?.id ?? null;
      const outId = event.teams?.out?.id ?? null;
      let direction: TransferDirection | null = null;
      if (inId === teamApiId) direction = "IN";
      else if (outId === teamApiId) direction = "OUT";
      if (!direction) {
        skipped += 1;
        continue;
      }

      await prisma.teamTransfer.upsert({
        where: {
          teamId_playerApiId_transferDate_direction: {
            teamId: team.id,
            playerApiId: playerApiId ?? 0,
            transferDate,
            direction,
          },
        },
        create: {
          teamId: team.id,
          playerApiId: playerApiId ?? 0,
          playerId: player?.id ?? null,
          playerName,
          direction,
          fromTeamName: event.teams?.out?.name ?? null,
          toTeamName: event.teams?.in?.name ?? null,
          transferDate,
          transferType: event.type ?? null,
          sourceUpdatedAt: now,
        },
        update: {
          playerId: player?.id ?? null,
          playerName,
          fromTeamName: event.teams?.out?.name ?? null,
          toTeamName: event.teams?.in?.name ?? null,
          transferType: event.type ?? null,
          sourceUpdatedAt: now,
        },
      });
      upserted += 1;
    }
  }

  return {
    teamApiId,
    rowsReceived: blocks.length,
    upserted,
    skippedOld,
    skipped,
  };
}

export async function importTransfersForTeams(
  teamApiIds: number[],
  options?: { lookbackDays?: number },
): Promise<{ teams: number; upserted: number; errors: string[] }> {
  const unique = [...new Set(teamApiIds.filter((id) => Number.isInteger(id) && id > 0))];
  let upserted = 0;
  const errors: string[] = [];

  for (const teamApiId of unique) {
    try {
      const result = await importTransfersForTeam(teamApiId, options);
      upserted += result.upserted;
    } catch (error) {
      errors.push(
        `${teamApiId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return { teams: unique.length, upserted, errors };
}
