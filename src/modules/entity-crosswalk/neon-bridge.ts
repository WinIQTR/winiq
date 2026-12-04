import { prisma } from "@/lib/prisma";
import type { CrosswalkEntity } from "./types";
import { externalIdsFromApiFootball } from "./registry";

/**
 * Enrich crosswalk from Neon Team/League rows by apiId.
 * Read-only — never calls API-Football.
 */
export async function loadNeonTeamCrosswalkExtras(opts?: {
  apiIds?: number[];
  limit?: number;
}): Promise<CrosswalkEntity[]> {
  const limit = opts?.limit ?? 500;
  const teams = await prisma.team.findMany({
    where: opts?.apiIds?.length
      ? { apiId: { in: opts.apiIds } }
      : undefined,
    select: {
      id: true,
      apiId: true,
      name: true,
      shortName: true,
      code: true,
      country: { select: { name: true } },
    },
    take: limit,
    orderBy: { apiId: "asc" },
  });

  return teams
    .filter((t) => t.apiId > 0)
    .map((t) => {
      const apiId = t.apiId;
      const aliases = [t.shortName, t.code]
        .filter((v): v is string => Boolean(v && v.trim()))
        .filter((v) => v !== t.name);
      return {
        id: `neon_team_${apiId}`,
        kind: "team" as const,
        name: t.name,
        country: t.country?.name ?? null,
        aliases,
        externalIds: externalIdsFromApiFootball(apiId, "team"),
        neonId: t.id,
      } satisfies CrosswalkEntity;
    });
}

export async function loadNeonLeagueCrosswalkExtras(opts?: {
  apiIds?: number[];
  limit?: number;
}): Promise<CrosswalkEntity[]> {
  const limit = opts?.limit ?? 200;
  const leagues = await prisma.league.findMany({
    where: opts?.apiIds?.length
      ? { apiId: { in: opts.apiIds } }
      : undefined,
    select: {
      id: true,
      apiId: true,
      name: true,
      country: { select: { name: true } },
    },
    take: limit,
    orderBy: { apiId: "asc" },
  });

  return leagues
    .filter((l) => l.apiId > 0)
    .map((l) => {
      const apiId = l.apiId;
      return {
        id: `neon_comp_${apiId}`,
        kind: "competition" as const,
        name: l.name,
        country: l.country?.name ?? null,
        aliases: [],
        externalIds: externalIdsFromApiFootball(apiId, "competition"),
        neonId: l.id,
      } satisfies CrosswalkEntity;
    });
}

export type NeonTeamMatch = {
  neonTeamId: number;
  apiId: number;
  name: string;
  source: "api_id" | "crosswalk_name" | "neon_name";
};

/**
 * Resolve a free-text / foreign-id team reference to a Neon Team row
 * without burning API-Football quota.
 */
export async function resolveTeamAgainstNeon(input: {
  name?: string | null;
  apiFootballId?: number | null;
  registryMatchApiId?: number | null;
}): Promise<NeonTeamMatch | null> {
  const apiId =
    input.apiFootballId ??
    input.registryMatchApiId ??
    null;

  if (apiId && apiId > 0) {
    const byApi = await prisma.team.findUnique({
      where: { apiId },
      select: { id: true, apiId: true, name: true },
    });
    if (byApi?.apiId) {
      return {
        neonTeamId: byApi.id,
        apiId: byApi.apiId,
        name: byApi.name,
        source: input.apiFootballId ? "api_id" : "crosswalk_name",
      };
    }
  }

  const name = input.name?.trim();
  if (!name) return null;

  const byName = await prisma.team.findFirst({
    where: {
      OR: [
        { name: { equals: name, mode: "insensitive" } },
        { shortName: { equals: name, mode: "insensitive" } },
      ],
    },
    select: { id: true, apiId: true, name: true },
  });

  if (byName?.apiId) {
    return {
      neonTeamId: byName.id,
      apiId: byName.apiId,
      name: byName.name,
      source: "neon_name",
    };
  }

  return null;
}
