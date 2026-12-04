import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  applyCrosswalkOverlay,
  buildEntityCrosswalk,
  type CrosswalkEntity,
  type CrosswalkSeedFile,
  type EntityCrosswalkRegistry,
} from "@/modules/entity-crosswalk";

const OVERLAY_PATH = path.join(
  process.cwd(),
  "config",
  "entity-crosswalk.json",
);

let cachedRegistry: EntityCrosswalkRegistry | null = null;

async function loadOverlayEntities(): Promise<CrosswalkEntity[]> {
  try {
    const raw = await readFile(OVERLAY_PATH, "utf8");
    const parsed = JSON.parse(raw) as CrosswalkSeedFile;
    if (!Array.isArray(parsed.entities)) return [];
    return applyCrosswalkOverlay(parsed.entities);
  } catch {
    return [];
  }
}

/** Cached local registry (seed + config overlay). No Neon, no API. */
export async function getEntityCrosswalk(): Promise<EntityCrosswalkRegistry> {
  if (cachedRegistry) return cachedRegistry;
  const extras = await loadOverlayEntities();
  cachedRegistry = buildEntityCrosswalk(extras);
  return cachedRegistry;
}

/** Test helper — drop cache between selftests. */
export function resetEntityCrosswalkCache(): void {
  cachedRegistry = null;
}

export async function resolveApiFootballTeamIdFromName(
  name: string,
): Promise<number | null> {
  const registry = await getEntityCrosswalk();
  const entity = registry.matchTeamName(name);
  return entity ? registry.apiFootballId(entity) : null;
}

export async function translateExternalTeamId(
  fromProvider: Parameters<EntityCrosswalkRegistry["translate"]>[0],
  id: string,
  toProvider: Parameters<EntityCrosswalkRegistry["translate"]>[2] = "api_football",
): Promise<string | null> {
  const registry = await getEntityCrosswalk();
  return registry.translate(fromProvider, id, toProvider, "team");
}
