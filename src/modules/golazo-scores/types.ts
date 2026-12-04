/**
 * Golazo-inspired scores board UX (MIT patterns only — no Go TUI port).
 * Neon Match rows only; no invented scores; no Free-quota poller.
 */

export type ScoresDateRange = "today" | "days3" | "days5" | "tomorrow";

export type ScoresSlateFilter = "all" | "live" | "scheduled" | "finished";

export type ScoresMatchStatus =
  | "SCHEDULED"
  | "LIVE"
  | "FINISHED"
  | "POSTPONED"
  | "CANCELLED";

export type ScoresMatchRow = {
  matchId: number;
  kickoffAt: string; // ISO
  status: ScoresMatchStatus;
  statusShort: string | null;
  homeTeam: string;
  awayTeam: string;
  homeTeamLogo: string | null;
  awayTeamLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  leagueName: string;
  leagueApiId: number | null;
  round: string | null;
};

export type ScoresLeagueGroup = {
  leagueKey: string;
  leagueName: string;
  leagueApiId: number | null;
  matches: ScoresMatchRow[];
};

export type ScoresBoardModel = {
  timezone: "Europe/Istanbul";
  range: ScoresDateRange;
  slate: ScoresSlateFilter;
  /** Inclusive calendar start key YYYY-MM-DD (Istanbul). */
  fromDayKey: string;
  /** Exclusive calendar end key YYYY-MM-DD (Istanbul). */
  toDayKeyExclusive: string;
  dayLabelTr: string;
  dayLabelEn: string;
  totals: {
    all: number;
    live: number;
    scheduled: number;
    finished: number;
  };
  leagues: ScoresLeagueGroup[];
  /** True when Neon returned zero rows for the window/filter. */
  empty: boolean;
  emptyReasonTr: string;
  emptyReasonEn: string;
};
