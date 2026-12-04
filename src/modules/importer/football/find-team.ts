import { prisma } from "@/lib/prisma";
import { resolveImporterTeam } from "./resolve-team";

/**
 * Locate Neon Team for an API-Football payload team.
 * 1) Exact apiId (fast path)
 * 2) Crosswalk name → apiId → Neon (no API refetch)
 */
export async function findNeonTeamIdForApiFootballTeam(input: {
  apiId: number;
  name?: string | null;
}): Promise<number | null> {
  if (Number.isInteger(input.apiId) && input.apiId > 0) {
    const direct = await prisma.team.findUnique({
      where: { apiId: input.apiId },
      select: { id: true },
    });
    if (direct) return direct.id;
  }

  if (!input.name?.trim()) return null;

  const resolved = await resolveImporterTeam({
    name: input.name,
    apiFootballId: null,
  });

  return resolved.neon?.neonTeamId ?? null;
}
