import {
  buildEntityCrosswalk,
  type EntityCrosswalkRegistry,
} from "./registry";
import type {
  CrosswalkEntity,
  CrosswalkProvider,
  ResolveResult,
} from "./types";

type NeonTeamMatch = {
  neonTeamId: number;
  apiId: number;
  name: string;
  source: "api_id" | "crosswalk_name" | "neon_name";
};

async function resolveTeamAgainstNeon(input: {
  name?: string | null;
  apiFootballId?: number | null;
  registryMatchApiId?: number | null;
}): Promise<NeonTeamMatch | null> {
  const { resolveTeamAgainstNeon: resolve } = await import("./neon-bridge");
  return resolve(input);
}

export type TeamRefInput = {
  name?: string | null;
  apiFootballId?: number | string | null;
  /** Foreign provider id when not api_football. */
  provider?: CrosswalkProvider;
  providerId?: string | null;
};

export type TeamRefResolution = {
  entity: CrosswalkEntity | null;
  apiFootballId: number | null;
  neon: NeonTeamMatch | null;
  via:
    | "api_football_id"
    | "provider_translate"
    | "name_crosswalk"
    | "neon_name"
    | "unresolved";
};

function parseApiId(
  value: number | string | null | undefined,
): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
}

/**
 * Resolve a team reference for importer / data-centre matching.
 * Never calls API-Football — registry + Neon only.
 */
export async function resolveTeamRef(
  input: TeamRefInput,
  registry: EntityCrosswalkRegistry = buildEntityCrosswalk(),
): Promise<TeamRefResolution> {
  const directApi = parseApiId(input.apiFootballId);
  if (directApi) {
    const resolved = registry.resolve({
      provider: "api_football",
      id: String(directApi),
      kind: "team",
    });
    const entity = "entity" in resolved ? resolved.entity : null;
    const neon = await resolveTeamAgainstNeon({
      apiFootballId: directApi,
      name: input.name,
    });
    return {
      entity,
      apiFootballId: directApi,
      neon,
      via: "api_football_id",
    };
  }

  if (input.provider && input.providerId && input.provider !== "api_football") {
    const translated = registry.translate(
      input.provider,
      String(input.providerId),
      "api_football",
      "team",
    );
    const apiId = parseApiId(translated);
    if (apiId) {
      const entityHit = registry.resolve({
        provider: "api_football",
        id: String(apiId),
        kind: "team",
      });
      const neon = await resolveTeamAgainstNeon({
        apiFootballId: apiId,
        name: input.name,
      });
      return {
        entity: "entity" in entityHit ? entityHit.entity : null,
        apiFootballId: apiId,
        neon,
        via: "provider_translate",
      };
    }
  }

  if (input.name?.trim()) {
    const entity = registry.matchTeamName(input.name);
    const apiId = entity ? registry.apiFootballId(entity) : null;
    const neon = await resolveTeamAgainstNeon({
      name: input.name,
      registryMatchApiId: apiId,
    });
    if (entity || neon) {
      return {
        entity,
        apiFootballId: apiId ?? neon?.apiId ?? null,
        neon,
        via: entity ? "name_crosswalk" : "neon_name",
      };
    }
  }

  return {
    entity: null,
    apiFootballId: null,
    neon: null,
    via: "unresolved",
  };
}

export function resolveProviderBatch(
  queries: Array<{
    provider: CrosswalkProvider;
    id: string;
    kind?: "team" | "competition";
  }>,
  registry: EntityCrosswalkRegistry = buildEntityCrosswalk(),
): ResolveResult[] {
  return registry.resolveBatch(queries);
}
