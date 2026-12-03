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

/** Highest |% fark| / oran sapması first → lowest; stable tie-break. */
export function sortOddsResearchRowsByDeviation(
  rows: readonly OddsResearchRow[],
): OddsResearchRow[] {
  return [...rows].sort((a, b) => {
    const diff = rowDeviationAbs(b) - rowDeviationAbs(a);
    if (diff !== 0) return diff;
    const kick = a.kickoffAt.getTime() - b.kickoffAt.getTime();
    if (kick !== 0) return kick;
    if (a.matchId !== b.matchId) return a.matchId - b.matchId;
    const market = a.marketKey.localeCompare(b.marketKey);
    if (market !== 0) return market;
    return a.selectionKey.localeCompare(b.selectionKey);
  });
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
 * expandable siblings. Groups ordered by primary row deviation.
 */
export function groupOddsResearchRowsByMatch(
  rows: readonly OddsResearchRow[],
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

  return groups.sort((a, b) => {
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
