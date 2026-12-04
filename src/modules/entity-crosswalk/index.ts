export type {
  CrosswalkEntity,
  CrosswalkProvider,
  CrosswalkSeedFile,
  EntityKind,
  ExternalIdMap,
  NameMatch,
  ResolveHit,
  ResolveMiss,
  ResolveQuery,
  ResolveResult,
} from "./types";

export {
  normalizeEntityName,
  namesEqual,
  namesSoftMatch,
  stripDiacritics,
} from "./normalize";

export { CROSSWALK_SEED, CROSSWALK_SEED_VERSION } from "./seed";

export {
  applyCrosswalkOverlay,
  buildEntityCrosswalk,
  externalIdsFromApiFootball,
  isKnownProvider,
  type EntityCrosswalkRegistry,
} from "./registry";

export {
  resolveProviderBatch,
  resolveTeamRef,
  type TeamRefInput,
  type TeamRefResolution,
} from "./match";
