export {
  API_FOOTBALL_PROVIDER_ID,
  ODDS_API_MOCK_PROVIDER_ID,
  resolveExtraProviderEnv,
  type OddsProviderAdapter,
} from "./adapters";

export {
  compareBookmakerToMarket,
  deviationPct,
  groupComparableQuotes,
  leaveOneOutMedian,
  marginNormalizedImpliedForBook,
  median,
  pickStrongestDeviation,
  quotesMatchLine,
} from "./compare";

export {
  DEFAULT_DONT_MISS_THRESHOLD_PCT,
  DEFAULT_ODDS_RESEARCH_CONFIG,
  INSUFFICIENT_BOOKS_MESSAGE,
  NO_COVERAGE_MESSAGE,
  STALE_MESSAGE,
  THEORETICAL_ARB_DISCLOSURE,
  resolveOddsResearchConfig,
} from "./config";

export {
  evaluateResearchFreshness,
  latestQuoteTime,
  quotesAreComparable,
  resolveAllowedSourceOddsAgeMinutes,
} from "./freshness";

export {
  loadMatchMetaForResearch,
  loadStoredOddsQuotes,
} from "./load-quotes";

export { summarizeOddsMovement } from "./movement";

export {
  comparisonKey,
  impliedFromDecimal,
  linesEqual,
  normalizeImpliedByBookMargin,
  normalizeLine,
  oddsSnapshotUniqueKey,
  parseDecimalOdds,
  round,
} from "./normalize";

export {
  buildArchiveEntry,
  buildArchiveExportPayload,
  appendOddsResearchArchive,
  listOddsResearchArchives,
  toArchiveRow,
  ODDS_RESEARCH_ARCHIVE_PATH,
  type OddsResearchArchiveEntry,
  type OddsResearchArchiveRow,
} from "./archive";

export {
  filterOddsResearchRowsByMonthWindow,
  filterOddsResearchRowsByTimeScope,
  groupOddsResearchRowsByMatch,
  rowDeviationAbs,
  sortOddsResearchRowsByDeviation,
  sortOddsResearchRowsFutureFirst,
  type OddsResearchMatchGroup,
} from "./board-view";

export {
  DEFAULT_DONT_MISS_MAX,
  bookMarginNormalizedHoldPct,
  pickDontMissHighlights,
  piyasaTutmaOlasiligiPct,
  qualifiesDontMiss,
  resolveDontMissThresholdPct,
  type DontMissHighlight,
} from "./dont-miss";

export {
  DEFAULT_ODDS_RESEARCH_DAYS_AHEAD,
  DEFAULT_ODDS_RESEARCH_DAYS_BACK,
  filterOddsResearchRows,
  resolveOddsResearchDaysAhead,
  resolveOddsResearchDaysBack,
  resolveOddsResearchTimeScope,
} from "./board-filters";

export {
  buildOddsResearchRows,
  emptyBoardMessage,
  loadOddsResearchBoard,
} from "./research-board";

export {
  ODDS_RESEARCH_SNAPSHOT_PATH,
  readOddsResearchSnapshot,
  writeOddsResearchSnapshot,
} from "./snapshot";

export {
  detectTheoreticalOneXTwoArb,
  oneXTwoImpliedTotal,
} from "./theoretical-arb";

export type * from "./types";
