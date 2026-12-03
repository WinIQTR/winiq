import type { OddsResearchRow, OddsResearchTimeScope } from "./types";

export type { OddsResearchTimeScope };

/** Absolute % fark (best vs median), falling back to oran sapması |deviation|. */
export function rowDeviationAbs(row: OddsResearchRow): number {
  if (row.bestVsMedianPct != null && Number.isFinite(row.bestVsMedianPct)) {
    return Math.abs(row.bestVsMedianPct);
  }
  const sapma = row.oranSapmasi?.deviationPct;
  if (sapma != null && Number.isFinite(sapma)) {
    return Math.abs(sapma);
  }
  return 0;
}

function compareRowsByDeviationThenKickoff(
  a: OddsResearchRow,
  b: OddsResearchRow,
): number {
  const diff = rowDeviationAbs(b) - rowDeviationAbs(a);
  if (diff !== 0) return diff;
  const kick = a.kickoffAt.getTime() - b.kickoffAt.getTime();
  if (kick !== 0) return kick;
  if (a.matchId !== b.matchId) return a.matchId - b.matchId;
  const market = a.marketKey.localeCompare(b.marketKey);
  if (market !== 0) return market;
  return a.selectionKey.localeCompare(b.selectionKey);
}

/** Highest |% fark| / oran sapması first → lowest; stable tie-break. */
export function sortOddsResearchRowsByDeviation(
  rows: readonly OddsResearchRow[],
): OddsResearchRow[] {
  return [...rows].sort(compareRowsByDeviationThenKickoff);
}

/**
 * Future/current kickoffs first (still by |% fark|), then past kickoffs at the
 * bottom of the list — still visible inside the month window.
 */
export function sortOddsResearchRowsFutureFirst(
  rows: readonly OddsResearchRow[],
  now: Date = new Date(),
): OddsResearchRow[] {
  const nowMs = now.getTime();
  const future: OddsResearchRow[] = [];
  const past: OddsResearchRow[] = [];
  for (const row of rows) {
    if (row.kickoffAt.getTime() >= nowMs) future.push(row);
    else past.push(row);
  }
  future.sort(compareRowsByDeviationThenKickoff);
  past.sort(compareRowsByDeviationThenKickoff);
  return [...future, ...past];
}

export type OddsResearchMatchGroup = {
  matchId: number;
  homeTeam: string;
  awayTeam: string;
  leagueName: string;
  leagueApiId: number;
  kickoffAt: Date;
  /** Market/selection with the highest |deviation| for this match. */
  primary: OddsResearchRow;
  /** Remaining markets for the match, already sorted by |deviation| desc. */
  others: OddsResearchRow[];
};

/**
 * One primary row per match (highest |deviation|), remaining markets as
 * expandable siblings. Groups: future/current first, past at bottom; within
 * each bucket by primary |deviation|.
 */
export function groupOddsResearchRowsByMatch(
  rows: readonly OddsResearchRow[],
  now: Date = new Date(),
): OddsResearchMatchGroup[] {
  const byMatch = new Map<number, OddsResearchRow[]>();
  for (const row of rows) {
    const list = byMatch.get(row.matchId) ?? [];
    list.push(row);
    byMatch.set(row.matchId, list);
  }

  const groups: OddsResearchMatchGroup[] = [];
  for (const [, matchRows] of byMatch) {
    const sorted = sortOddsResearchRowsByDeviation(matchRows);
    const primary = sorted[0];
    groups.push({
      matchId: primary.matchId,
      homeTeam: primary.homeTeam,
      awayTeam: primary.awayTeam,
      leagueName: primary.leagueName,
      leagueApiId: primary.leagueApiId,
      kickoffAt: primary.kickoffAt,
      primary,
      others: sorted.slice(1),
    });
  }

  const nowMs = now.getTime();
  return groups.sort((a, b) => {
    const aPast = a.kickoffAt.getTime() < nowMs;
    const bPast = b.kickoffAt.getTime() < nowMs;
    if (aPast !== bPast) return aPast ? 1 : -1;
    const diff = rowDeviationAbs(b.primary) - rowDeviationAbs(a.primary);
    if (diff !== 0) return diff;
    const kick = a.kickoffAt.getTime() - b.kickoffAt.getTime();
    if (kick !== 0) return kick;
    return a.matchId - b.matchId;
  });
}

export function filterOddsResearchRowsByTimeScope(
  rows: readonly OddsResearchRow[],
  scope: OddsResearchTimeScope,
  now: Date = new Date(),
): OddsResearchRow[] {
  if (scope === "all") return [...rows];
  const nowMs = now.getTime();
  return rows.filter((row) => {
    const kick = row.kickoffAt.getTime();
    return scope === "future" ? kick >= nowMs : kick < nowMs;
  });
}

/** Clip rows to [now - daysBack, now + daysAhead] (~1 month board window). */
export function filterOddsResearchRowsByMonthWindow(
  rows: readonly OddsResearchRow[],
  options: {
    now?: Date;
    daysAhead: number;
    daysBack: number;
  },
): OddsResearchRow[] {
  const nowMs = (options.now ?? new Date()).getTime();
  const aheadMs = Math.max(0, options.daysAhead) * 24 * 60 * 60 * 1000;
  const backMs = Math.max(0, options.daysBack) * 24 * 60 * 60 * 1000;
  const fromMs = nowMs - backMs;
  const toMs = nowMs + aheadMs;
  return rows.filter((row) => {
    const kick = row.kickoffAt.getTime();
    return kick >= fromMs && kick <= toMs;
  });
}
