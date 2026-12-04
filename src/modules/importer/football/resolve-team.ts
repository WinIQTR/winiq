/**
 * Importer-facing team resolve — Neon + local crosswalk only.
 * Does not call API-Football (protect Free tier quota).
 */

import { getEntityCrosswalk } from "@/lib/entity-crosswalk";
import {
  resolveTeamRef,
  type TeamRefInput,
  type TeamRefResolution,
} from "@/modules/entity-crosswalk";

export type { TeamRefInput, TeamRefResolution };

export async function resolveImporterTeam(
  input: TeamRefInput,
): Promise<TeamRefResolution> {
  const registry = await getEntityCrosswalk();
  return resolveTeamRef(input, registry);
}

/**
 * Prefer Neon team id for an API-Football team id, else null.
 * Name is only used when apiFootballId is missing.
 */
export async function resolveImporterTeamNeonId(
  input: TeamRefInput,
): Promise<number | null> {
  const hit = await resolveImporterTeam(input);
  return hit.neon?.neonTeamId ?? null;
}
