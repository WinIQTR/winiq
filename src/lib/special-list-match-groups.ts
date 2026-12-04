import type { SpecialListCandidate } from "@/lib/special-list-shared";

export type SpecialListMatchGroup = {
  matchId: number;
  /**
   * Ranked pick for this match — the first row from the caller-sorted list
   * (default model % desc via `sortSpecialCandidates`).
   */
  featured: SpecialListCandidate;
  /** Remaining picks for the same match (model % desc, then odds). */
  rest: SpecialListCandidate[];
};

/**
 * Group Special List rows by match. Group order and featured pick follow
 * first appearance in `rows`, preserving caller sort (default model %
 * descending, or admin date / odds overrides). Extra picks under a match
 * are ordered by model probability descending.
 */
export function groupSpecialListByMatchOdds(
  rows: readonly SpecialListCandidate[],
): SpecialListMatchGroup[] {
  const byMatch = new Map<number, SpecialListCandidate[]>();
  const order: number[] = [];

  for (const row of rows) {
    const id = row.prediction.matchId;
    const list = byMatch.get(id);
    if (list) {
      list.push(row);
    } else {
      byMatch.set(id, [row]);
      order.push(id);
    }
  }

  return order.flatMap((matchId) => {
    const picks = byMatch.get(matchId);
    if (!picks?.length) return [];
    const [featured, ...extras] = picks;
    if (!featured) return [];
    const rest = extras.sort(
      (a, b) =>
        b.probability - a.probability ||
        b.fairOdds - a.fairOdds ||
        a.marketKey.localeCompare(b.marketKey),
    );
    return [
      {
        matchId,
        featured,
        rest,
      },
    ];
  });
}
