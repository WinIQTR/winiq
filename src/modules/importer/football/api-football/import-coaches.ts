import { apiFootballRequest } from "@/lib/api-football/client";
import { prisma } from "@/lib/prisma";

type CoachCareerRow = {
  team?: { id?: number | null; name?: string | null } | null;
  start?: string | null;
  end?: string | null;
};

type CoachRow = {
  id: number;
  name?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  nationality?: string | null;
  photo?: string | null;
  team?: { id?: number | null; name?: string | null } | null;
  career?: CoachCareerRow[] | null;
};

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function resolveCurrentTenure(
  teamApiId: number,
  row: CoachRow,
): { startDate: Date | null; endDate: Date | null } {
  const career = Array.isArray(row.career) ? row.career : [];
  const matches = career.filter((item) => item.team?.id === teamApiId);
  const open = matches.find((item) => !item.end);
  const picked = open ?? matches[matches.length - 1] ?? null;
  return {
    startDate: parseDate(picked?.start),
    endDate: parseDate(picked?.end),
  };
}

export type ImportCoachesResult = {
  teamApiId: number;
  rowsReceived: number;
  upserted: number;
  skipped: number;
};

/**
 * Pulls /coachs?team=… and upserts the current coach row for that club.
 */
export async function importCoachesForTeam(
  teamApiId: number,
): Promise<ImportCoachesResult> {
  if (!Number.isInteger(teamApiId) || teamApiId <= 0) {
    throw new Error("Geçerli bir takım API ID değeri girilmelidir.");
  }

  const team = await prisma.team.findUnique({
    where: { apiId: teamApiId },
    select: { id: true },
  });
  if (!team) {
    throw new Error(`${teamApiId} API ID değerine sahip takım bulunamadı.`);
  }

  const data = await apiFootballRequest<CoachRow[]>("coachs", {
    team: teamApiId,
  });

  const rows = data.response ?? [];
  let upserted = 0;
  let skipped = 0;
  const now = new Date();

  for (const row of rows) {
    if (!row?.id || !row.name) {
      skipped += 1;
      continue;
    }

    const tenure = resolveCurrentTenure(teamApiId, row);
    // Prefer open tenure; if API returns only historical coaches, keep the
    // most recent closed spell but do not mark it as "current" for tips.
    await prisma.teamCoach.upsert({
      where: { apiId: row.id },
      create: {
        teamId: team.id,
        apiId: row.id,
        name: row.name.trim(),
        firstName: row.firstname?.trim() || null,
        lastName: row.lastname?.trim() || null,
        nationality: row.nationality?.trim() || null,
        photoUrl: row.photo ?? null,
        startDate: tenure.startDate,
        endDate: tenure.endDate,
        sourceUpdatedAt: now,
      },
      update: {
        teamId: team.id,
        name: row.name.trim(),
        firstName: row.firstname?.trim() || null,
        lastName: row.lastname?.trim() || null,
        nationality: row.nationality?.trim() || null,
        photoUrl: row.photo ?? null,
        startDate: tenure.startDate,
        endDate: tenure.endDate,
        sourceUpdatedAt: now,
      },
    });
    upserted += 1;
  }

  return {
    teamApiId,
    rowsReceived: rows.length,
    upserted,
    skipped,
  };
}

export async function importCoachesForTeams(
  teamApiIds: number[],
): Promise<{ teams: number; upserted: number; errors: string[] }> {
  const unique = [...new Set(teamApiIds.filter((id) => Number.isInteger(id) && id > 0))];
  let upserted = 0;
  const errors: string[] = [];

  for (const teamApiId of unique) {
    try {
      const result = await importCoachesForTeam(teamApiId);
      upserted += result.upserted;
    } catch (error) {
      errors.push(
        `${teamApiId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return { teams: unique.length, upserted, errors };
}
