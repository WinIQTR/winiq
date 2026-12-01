import type { SpecialListCandidate } from "@/lib/special-list-shared";

export type SpecialListMatchGroup = {
  matchId: number;
  /** Highest fair odds pick — shown first as the featured/popular row. */
  featured: SpecialListCandidate;
  /** Remaining picks for the same match (odds desc). */
  rest: SpecialListCandidate[];
};

function kickoffMs(value: Date | string): number {
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Group Special List rows by match. Featured pick = highest fair odds
 * (most popular/attractive odds). Groups ordered by featured odds desc.
 */
export function groupSpecialListByMatchOdds(
  rows: readonly SpecialListCandidate[],
): SpecialListMatchGroup[] {
  const byMatch = new Map<number, SpecialListCandidate[]>();
  for (const row of rows) {
    const id = row.prediction.matchId;
    const list = byMatch.get(id);
    if (list) list.push(row);
    else byMatch.set(id, [row]);
  }

  const groups: SpecialListMatchGroup[] = [];
  for (const [, picks] of byMatch) {
    const ordered = [...picks].sort(
      (a, b) =>
        b.fairOdds - a.fairOdds ||
        b.probability - a.probability ||
        a.marketKey.localeCompare(b.marketKey),
    );
    const [featured, ...rest] = ordered;
    if (!featured) continue;
    groups.push({
      matchId: featured.prediction.matchId,
      featured,
      rest,
    });
  }

  groups.sort(
    (a, b) =>
      b.featured.fairOdds - a.featured.fairOdds ||
      kickoffMs(a.featured.prediction.kickoffAt) -
        kickoffMs(b.featured.prediction.kickoffAt),
  );
  return groups;
}
