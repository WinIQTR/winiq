import type { FormResult } from "@/lib/team-recent-form-types";

/** Wins/losses with |GD| ≥ this count as "marginal" (convincing) results. */
export const MARGINAL_GD_THRESHOLD = 2;

/**
 * Count recent results where |GD| ≥ threshold and the side matches.
 * `side: "win"` → convincing wins; `"loss"` → heavy losses; `"any"` → either.
 */
export function countMarginalResults(
  results: FormResult[] | undefined | null,
  gds: number[] | undefined | null,
  side: "win" | "loss" | "any" = "any",
  threshold = MARGINAL_GD_THRESHOLD,
): number {
  if (!results?.length || !gds?.length) return 0;
  const n = Math.min(results.length, gds.length);
  let count = 0;
  for (let i = 0; i < n; i += 1) {
    const result = results[i]!;
    const gd = gds[i]!;
    if (Math.abs(gd) < threshold) continue;
    if (side === "win" && result !== "W") continue;
    if (side === "loss" && result !== "L") continue;
    count += 1;
  }
  return count;
}
