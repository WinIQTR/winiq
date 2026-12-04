import { namesEqual, namesSoftMatch, normalizeEntityName } from "./normalize";
import { CROSSWALK_SEED, CROSSWALK_SEED_VERSION } from "./seed";
import type {
  CrosswalkEntity,
  CrosswalkProvider,
  EntityKind,
  ExternalIdMap,
  NameMatch,
  ResolveMiss,
  ResolveQuery,
  ResolveResult,
} from "./types";

const PROVIDERS: ReadonlySet<CrosswalkProvider> = new Set([
  "api_football",
  "transfermarkt",
  "fbref",
  "clubelo",
  "wikidata",
  "fotmob",
  "winiq",
]);

function providerKey(
  provider: CrosswalkProvider,
  id: string,
  kind?: EntityKind,
): string {
  const base = `${provider}:${String(id).trim()}`;
  return kind ? `${kind}|${base}` : base;
}

function cloneEntity(
  entity: CrosswalkEntity,
): CrosswalkEntity {
  return {
    ...entity,
    aliases: entity.aliases ? [...entity.aliases] : [],
    externalIds: { ...entity.externalIds },
  };
}

function mergeEntity(
  base: CrosswalkEntity,
  patch: CrosswalkEntity,
): CrosswalkEntity {
  const aliases = new Set<string>([
    ...(base.aliases ?? []),
    ...(patch.aliases ?? []),
  ]);
  if (patch.name && !namesEqual(patch.name, base.name)) {
    aliases.add(patch.name);
  }
  return {
    ...base,
    name: patch.name || base.name,
    country: patch.country ?? base.country,
    aliases: [...aliases],
    externalIds: {
      ...base.externalIds,
      ...patch.externalIds,
    },
    neonId: patch.neonId ?? base.neonId,
  };
}

export type EntityCrosswalkRegistry = {
  version: string;
  size: number;
  list: (kind?: EntityKind) => CrosswalkEntity[];
  getById: (id: string) => CrosswalkEntity | null;
  resolve: (query: ResolveQuery) => ResolveResult;
  resolveBatch: (queries: ResolveQuery[]) => ResolveResult[];
  /** Translate one provider id → another (Reep-style resolve). */
  translate: (
    from: CrosswalkProvider,
    id: string,
    to: CrosswalkProvider,
    kind?: EntityKind,
  ) => string | null;
  searchByName: (
    name: string,
    opts?: { kind?: EntityKind; limit?: number },
  ) => NameMatch[];
  /** Prefer exact api_football / alias hit for importer matching. */
  matchTeamName: (name: string) => CrosswalkEntity | null;
  matchCompetitionName: (name: string) => CrosswalkEntity | null;
  apiFootballId: (entity: CrosswalkEntity) => number | null;
};

export function buildEntityCrosswalk(
  extras: CrosswalkEntity[] = [],
): EntityCrosswalkRegistry {
  const byLocalId = new Map<string, CrosswalkEntity>();
  const byProvider = new Map<string, CrosswalkEntity>();
  const byNormName = new Map<string, CrosswalkEntity[]>();

  const indexEntity = (raw: CrosswalkEntity) => {
    const entity = cloneEntity(raw);
    const existing = byLocalId.get(entity.id);
    const merged = existing ? mergeEntity(existing, entity) : entity;
    byLocalId.set(merged.id, merged);

    for (const [provider, id] of Object.entries(merged.externalIds) as [
      CrosswalkProvider,
      string | undefined,
    ][]) {
      if (!id) continue;
      byProvider.set(providerKey(provider, id), merged);
      byProvider.set(providerKey(provider, id, merged.kind), merged);
    }

    const names = [merged.name, ...(merged.aliases ?? [])];
    for (const name of names) {
      const key = `${merged.kind}|${normalizeEntityName(name)}`;
      const bucket = byNormName.get(key) ?? [];
      if (!bucket.some((e) => e.id === merged.id)) {
        bucket.push(merged);
        byNormName.set(key, bucket);
      }
    }
  };

  for (const entity of CROSSWALK_SEED) {
    indexEntity(entity);
  }
  for (const entity of extras) {
    indexEntity(entity);
  }

  const list = (kind?: EntityKind): CrosswalkEntity[] => {
    const all = [...byLocalId.values()].map(cloneEntity);
    return kind ? all.filter((e) => e.kind === kind) : all;
  };

  const getById = (id: string): CrosswalkEntity | null => {
    const hit = byLocalId.get(id);
    return hit ? cloneEntity(hit) : null;
  };

  const resolve = (query: ResolveQuery): ResolveResult => {
    const provider = query.provider;
    const id = String(query.id ?? "").trim();
    if (!provider || !id) {
      return {
        from: query,
        error: "missing_fields",
      } satisfies ResolveMiss;
    }
    if (!PROVIDERS.has(provider)) {
      return {
        from: query,
        error: "unknown_provider",
      } satisfies ResolveMiss;
    }

    const keyed = query.kind
      ? byProvider.get(providerKey(provider, id, query.kind))
      : byProvider.get(providerKey(provider, id));

    if (!keyed) {
      return {
        from: query,
        error: "not_found",
      } satisfies ResolveMiss;
    }

    return {
      from: query,
      entity: cloneEntity(keyed),
    };
  };

  const resolveBatch = (queries: ResolveQuery[]): ResolveResult[] =>
    queries.map(resolve);

  const translate = (
    from: CrosswalkProvider,
    id: string,
    to: CrosswalkProvider,
    kind?: EntityKind,
  ): string | null => {
    const hit = resolve({ provider: from, id, kind });
    if (!("entity" in hit)) return null;
    return hit.entity.externalIds[to] ?? null;
  };

  const searchByName = (
    name: string,
    opts?: { kind?: EntityKind; limit?: number },
  ): NameMatch[] => {
    const needle = normalizeEntityName(name);
    if (!needle) return [];
    const limit = opts?.limit ?? 8;
    const out: NameMatch[] = [];

    for (const entity of byLocalId.values()) {
      if (opts?.kind && entity.kind !== opts.kind) continue;
      const candidates = [entity.name, ...(entity.aliases ?? [])];
      for (const candidate of candidates) {
        if (namesEqual(candidate, name)) {
          out.push({ entity: cloneEntity(entity), matchedAs: candidate, score: 1 });
          break;
        }
        if (namesSoftMatch(candidate, name)) {
          out.push({ entity: cloneEntity(entity), matchedAs: candidate, score: 0.7 });
          break;
        }
      }
    }

    out.sort((a, b) => b.score - a.score || a.entity.name.localeCompare(b.entity.name));
    return out.slice(0, limit);
  };

  const matchTeamName = (name: string): CrosswalkEntity | null => {
    const hits = searchByName(name, { kind: "team", limit: 1 });
    return hits[0]?.score === 1 || hits[0]?.score === 0.7
      ? hits[0].entity
      : null;
  };

  const matchCompetitionName = (name: string): CrosswalkEntity | null => {
    const hits = searchByName(name, { kind: "competition", limit: 1 });
    return hits[0]?.entity ?? null;
  };

  const apiFootballId = (entity: CrosswalkEntity): number | null => {
    const raw = entity.externalIds.api_football;
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  return {
    version: CROSSWALK_SEED_VERSION,
    size: byLocalId.size,
    list,
    getById,
    resolve,
    resolveBatch,
    translate,
    searchByName,
    matchTeamName,
    matchCompetitionName,
    apiFootballId,
  };
}

/** Apply a config overlay: merge by id or by api_football id. */
export function applyCrosswalkOverlay(
  extras: CrosswalkEntity[],
): CrosswalkEntity[] {
  return extras.map(cloneEntity);
}

export function externalIdsFromApiFootball(
  apiId: number,
  kind: EntityKind,
): ExternalIdMap {
  return {
    api_football: String(apiId),
    winiq: kind === "team" ? `team:${apiId}` : `comp:${apiId}`,
  };
}

export function isKnownProvider(
  value: string,
): value is CrosswalkProvider {
  return PROVIDERS.has(value as CrosswalkProvider);
}
