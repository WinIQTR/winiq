/**
 * Reep-inspired entity ID crosswalk (v1-oriented local registry).
 * CC0 pattern inspiration — no Python/CSV bulk vendor; Neon + config first.
 */

export type EntityKind = "team" | "competition" | "player" | "coach";

/** Provider namespaces aligned with Reep / OpenAPI (subset WinIQ uses). */
export type CrosswalkProvider =
  | "api_football"
  | "transfermarkt"
  | "fbref"
  | "clubelo"
  | "wikidata"
  | "fotmob"
  | "winiq";

export type ExternalIdMap = Partial<Record<CrosswalkProvider, string>>;

export type CrosswalkEntity = {
  /** Stable local id (winiq_<kind>_<slug>). */
  id: string;
  kind: EntityKind;
  name: string;
  country?: string | null;
  aliases?: string[];
  externalIds: ExternalIdMap;
  /** Optional Neon primary key when linked. */
  neonId?: number | null;
};

export type ResolveQuery = {
  provider: CrosswalkProvider;
  id: string;
  kind?: EntityKind;
};

export type ResolveHit = {
  from: ResolveQuery;
  entity: CrosswalkEntity;
};

export type ResolveMiss = {
  from: ResolveQuery;
  error: "not_found" | "unknown_provider" | "missing_fields";
};

export type ResolveResult = ResolveHit | ResolveMiss;

export type NameMatch = {
  entity: CrosswalkEntity;
  matchedAs: string;
  score: number;
};

export type CrosswalkSeedFile = {
  version: string;
  entities: CrosswalkEntity[];
};
