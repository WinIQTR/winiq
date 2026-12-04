/**
 * odds-api OpenAPI-inspired mock contract (Apache-2.0 ideas).
 * Subset of OddsSnapshotResponse for bookmaker comparison harness.
 * Mock/test only — production odds stay API-Football + Neon.
 */

export const ODDS_API_MOCK_CONTRACT_VERSION = "winiq-odds-api-mock-v1";

/** OpenAPI-ish line item (events/{id}/odds/snapshot items[]). */
export type OddsApiSnapshotItem = {
  id: string;
  event_id: string;
  bookmaker: string;
  market_key: string;
  bet_type?: string | null;
  period?: string | null;
  side?: string | null;
  selection_name: string;
  /** Decimal price. */
  odds: number;
  fair_odds?: number | null;
  line?: number | null;
  is_available?: boolean;
};

export type OddsApiSnapshotResponse = {
  event_id: string;
  as_of_ts_ms: number;
  snapshot_capture_ts_ms?: number | null;
  items: OddsApiSnapshotItem[];
  next_cursor?: string | null;
  complete?: boolean;
  bookmakers_included?: string[];
  bookmaker_counts?: Record<string, number>;
};

export type OddsApiMockFixtureMeta = {
  contractVersion: typeof ODDS_API_MOCK_CONTRACT_VERSION;
  mode: "mock";
  /** Local WinIQ match id used when mapping into odds-research quotes. */
  winiqMatchId: number;
  homeTeam: string;
  awayTeam: string;
  leagueName: string;
  kickoffAt: string;
  notes?: string;
};

export type OddsApiMockFixtureFile = {
  meta: OddsApiMockFixtureMeta;
  snapshot: OddsApiSnapshotResponse;
};

export type ContractIssue = {
  path: string;
  message: string;
};

export type ContractValidation = {
  ok: boolean;
  issues: ContractIssue[];
};

export type MockHarnessCompareRow = {
  bookmaker: string;
  marketKey: string;
  selectionKey: string;
  line: number | null;
  odds: number;
  leaveOneOutMedian: number | null;
  deviationPct: number | null;
  isOranSapmasi: boolean;
  bookmakerCount: number;
};
