/** Oran Araştırması — bookmaker comparison types (no prediction model). */

export type OddsQuote = {
  matchId: number;
  marketKey: string;
  marketName: string;
  selectionKey: string;
  selectionName: string;
  /** Handicap / total line; null for markets without a line. */
  line: number | null;
  bookmakerId: number;
  bookmakerName: string;
  bookmakerApiId?: number | null;
  decimalOdds: number;
  source: string;
  sourceUpdatedAt: Date;
  capturedAt: Date;
};

export type ComparisonKeyParts = {
  matchId: number;
  marketKey: string;
  selectionKey: string;
  line: number | null;
};

export type OddsResearchConfig = {
  /** Default 5 — below this, no oran sapması / arb signal. */
  minBookmakers: number;
  /** Max age gap (ms) within a compare window for “same sample”. */
  comparableWindowMs: number;
  /** Capture age ceiling used with kickoff-relative freshness. */
  maximumCaptureAgeMinutes: number;
  /** Absolute deviation % vs leave-one-out median to label oran sapması. */
  deviationLabelThresholdPct: number;
  /**
   * Serious |% fark| threshold for top “Kaçırma” gold highlights.
   * Must sit clearly above `deviationLabelThresholdPct` (default 10).
   * Env: ODDS_RESEARCH_DONT_MISS_PCT.
   */
  dontMissThresholdPct: number;
};

export type FreshnessState = {
  isFresh: boolean;
  label: "Güncel" | "Güncel değil";
  minutesUntilKickoff: number;
  sourceOddsAgeMinutes: number;
  captureAgeMinutes: number;
  allowedSourceOddsAgeMinutes: number;
};

export type DeviationSignal = {
  subjectBookmakerId: number;
  subjectBookmakerName: string;
  subjectOdds: number;
  leaveOneOutMedian: number;
  /** (subject - median) / median * 100 */
  deviationPct: number;
  bookmakerCount: number;
  /** True when |deviationPct| meets configured threshold and enough books. */
  isOranSapmasi: boolean;
  label: "oran sapması" | "piyasa karşılaştırması" | null;
  insufficientReason: string | null;
};

export type TheoreticalArbLeg = {
  selectionKey: string;
  selectionName: string;
  decimalOdds: number;
  bookmakerId: number;
  bookmakerName: string;
  sourceUpdatedAt: Date;
  capturedAt: Date;
};

export type TheoreticalArbSignal = {
  present: boolean;
  label: "teorik arbitraj adayı" | null;
  impliedTotal: number;
  legs: TheoreticalArbLeg[];
  disclosure: string;
  blockedReason: string | null;
};

export type OddsMovementPoint = {
  decimalOdds: number;
  at: Date;
  bookmakerId: number;
  bookmakerName: string;
};

export type OddsMovementSummary = {
  open: OddsMovementPoint | null;
  last: OddsMovementPoint | null;
  preKickoffLast: OddsMovementPoint | null;
  changePctOpenToLast: number | null;
};

export type OddsResearchRowStatus =
  | "ok"
  | "insufficient"
  | "stale"
  | "missing"
  | "no_coverage";

export type OddsResearchRow = {
  matchId: number;
  leagueName: string;
  leagueApiId: number;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: Date;
  marketKey: string;
  marketName: string;
  selectionKey: string;
  selectionName: string;
  line: number | null;
  bestOdds: number | null;
  bestBookmakerName: string | null;
  /** API-Football bookmaker id when known — used for optional logo. */
  bestBookmakerApiId: number | null;
  marketMedian: number | null;
  /** Best vs median % when both present. */
  bestVsMedianPct: number | null;
  bookmakerCount: number;
  oranSapmasi: DeviationSignal | null;
  teorikArbitraj: TheoreticalArbSignal | null;
  movement: OddsMovementSummary;
  lastUpdateAt: Date | null;
  freshness: FreshnessState | null;
  status: OddsResearchRowStatus;
  statusMessage: string | null;
  quotes: OddsQuote[];
};

export type OddsResearchTimeScope = "future" | "past" | "all";

export type OddsResearchBoardFilters = {
  leagueApiId?: number | null;
  dateKey?: string | null;
  teamQuery?: string | null;
  bookmakerQuery?: string | null;
  marketKey?: string | null;
  matchId?: number | null;
  /**
   * Default board = all within ~1 month window (upcoming ~30d + recent past).
   * Explicit future / past filters still available.
   */
  timeScope?: OddsResearchTimeScope | null;
};

export type OddsResearchBoard = {
  generatedAt: Date;
  config: OddsResearchConfig;
  rows: OddsResearchRow[];
  coverageNotes: string[];
};
