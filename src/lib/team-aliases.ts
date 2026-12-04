import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  buildAliasIndex,
  canonicalizeTeamName,
  DEFAULT_TEAM_ALIASES,
  type TeamAliasTable,
} from "@/modules/match-context-engine";
import { CROSSWALK_SEED } from "@/modules/entity-crosswalk";
import { getEntityCrosswalk } from "@/lib/entity-crosswalk";

const ALIAS_PATH = path.join(process.cwd(), "config", "team-aliases.json");

let cachedIndex: Map<string, string> | null = null;

function aliasesFromCrosswalkSeed(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const entity of CROSSWALK_SEED) {
    if (entity.kind !== "team") continue;
    const aliases = [...(entity.aliases ?? [])];
    out[entity.name] = aliases;
  }
  return out;
}

export async function loadTeamAliasIndex(): Promise<Map<string, string>> {
  if (cachedIndex) return cachedIndex;
  const seeded = aliasesFromCrosswalkSeed();
  try {
    const raw = await readFile(ALIAS_PATH, "utf8");
    const parsed = JSON.parse(raw) as TeamAliasTable;
    cachedIndex = buildAliasIndex({
      aliases: {
        ...seeded,
        ...DEFAULT_TEAM_ALIASES.aliases,
        ...parsed.aliases,
      },
    });
  } catch {
    cachedIndex = buildAliasIndex({
      aliases: {
        ...seeded,
        ...DEFAULT_TEAM_ALIASES.aliases,
      },
    });
  }
  return cachedIndex;
}

export async function normalizeTeamName(rawName: string): Promise<string> {
  const registry = await getEntityCrosswalk();
  const hit = registry.matchTeamName(rawName);
  if (hit) return hit.name;

  const index = await loadTeamAliasIndex();
  return canonicalizeTeamName(rawName, index);
}
