import {
  filterOddsResearchRowsByMonthWindow,
  filterOddsResearchRowsByTimeScope,
  sortOddsResearchRowsFutureFirst,
} from "./board-view";
import type {
  OddsResearchBoardFilters,
  OddsResearchRow,
  OddsResearchTimeScope,
} from "./types";

/** Default: ~1 month upcoming kickoffs with stored odds (not “this week only”). */
export const DEFAULT_ODDS_RESEARCH_DAYS_AHEAD = 30;
/** Recent past included in the default month window (past rows sort to bottom). */
export const DEFAULT_ODDS_RESEARCH_DAYS_BACK = 30;

function istanbulDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function resolveOddsResearchDaysAhead(raw?: number | null): number {
  if (raw != null && Number.isFinite(raw) && raw > 0) {
    return Math.min(Math.floor(raw), 120);
  }
  const fromEnv = Number.parseInt(process.env.ODDS_RESEARCH_DAYS_AHEAD ?? "", 10);
  if (Number.isInteger(fromEnv) && fromEnv > 0) {
    return Math.min(fromEnv, 120);
  }
  return DEFAULT_ODDS_RESEARCH_DAYS_AHEAD;
}

export function resolveOddsResearchDaysBack(raw?: number | null): number {
  if (raw != null && Number.isFinite(raw) && raw >= 0) {
    return Math.min(Math.floor(raw), 120);
  }
  const fromEnv = Number.parseInt(process.env.ODDS_RESEARCH_DAYS_BACK ?? "", 10);
  if (Number.isInteger(fromEnv) && fromEnv >= 0) {
    return Math.min(fromEnv, 120);
  }
  return DEFAULT_ODDS_RESEARCH_DAYS_BACK;
}

export function resolveOddsResearchTimeScope(
  raw?: OddsResearchTimeScope | null,
): OddsResearchTimeScope {
  if (raw === "past" || raw === "future" || raw === "all") return raw;
  return "all";
}

export function filterOddsResearchRows(
  rows: readonly OddsResearchRow[],
  filters: OddsResearchBoardFilters,
  now: Date = new Date(),
  window?: { daysAhead?: number; daysBack?: number },
): OddsResearchRow[] {
  const team = filters.teamQuery?.trim().toLowerCase() ?? "";
  const book = filters.bookmakerQuery?.trim().toLowerCase() ?? "";
  const timeScope = resolveOddsResearchTimeScope(filters.timeScope);
  const daysAhead = resolveOddsResearchDaysAhead(window?.daysAhead);
  const daysBack = resolveOddsResearchDaysBack(window?.daysBack);

  const scoped = filterOddsResearchRowsByMonthWindow(
    filterOddsResearchRowsByTimeScope(rows, timeScope, now),
    { now, daysAhead, daysBack },
  );

  return sortOddsResearchRowsFutureFirst(
    scoped.filter((row) => {
      if (filters.matchId != null && row.matchId !== filters.matchId) return false;
      if (
        filters.leagueApiId != null &&
        row.leagueApiId !== filters.leagueApiId
      ) {
        return false;
      }
      if (filters.marketKey && row.marketKey !== filters.marketKey) return false;
      if (filters.dateKey && istanbulDateKey(row.kickoffAt) !== filters.dateKey) {
        return false;
      }
      if (team) {
        const hay = `${row.homeTeam} ${row.awayTeam}`.toLowerCase();
        if (!hay.includes(team)) return false;
      }
      if (book) {
        const names = [
          row.bestBookmakerName ?? "",
          ...row.quotes.map((quote) => quote.bookmakerName),
        ]
          .join(" ")
          .toLowerCase();
        if (!names.includes(book)) return false;
      }
      return true;
    }),
    now,
  );
}
