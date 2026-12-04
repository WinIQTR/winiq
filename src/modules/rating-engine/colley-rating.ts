/**
 * Colley ratings (win/loss Laplacian system with optional draws).
 * Reference: penaltyblog/ratings/colley.py — MIT formula port.
 */

import { solveLinearSystem } from "./linear-algebra";
import type {
  StrengthMatchInput,
  StrengthRatingTable,
  TeamStrengthRating,
} from "./strength-types";

export type ColleyConfig = {
  includeDraws: boolean;
  drawWeight: number;
};

export const DEFAULT_COLLEY_CONFIG: ColleyConfig = {
  includeDraws: true,
  drawWeight: 0.5,
};

function uniqueSortedTeamIds(
  matches: readonly StrengthMatchInput[],
): string[] {
  const set = new Set<string>();
  for (const match of matches) {
    set.add(match.homeTeamId);
    set.add(match.awayTeamId);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function computeColleyRatings(
  matches: readonly StrengthMatchInput[],
  config: ColleyConfig = DEFAULT_COLLEY_CONFIG,
): StrengthRatingTable {
  if (matches.length === 0) {
    return {
      method: "colley",
      teams: [],
      byTeamId: new Map(),
      matchesUsed: 0,
    };
  }

  const teams = uniqueSortedTeamIds(matches);
  const n = teams.length;
  const index = new Map(teams.map((id, i) => [id, i]));

  const c: number[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0),
  );
  const b = Array.from({ length: n }, () => 0);

  for (const match of matches) {
    const h = index.get(match.homeTeamId)!;
    const a = index.get(match.awayTeamId)!;
    c[h]![a]! -= 1;
    c[a]![h]! -= 1;

    if (match.homeScore > match.awayScore) {
      b[h]! += 1;
      b[a]! -= 1;
    } else if (match.homeScore < match.awayScore) {
      b[h]! -= 1;
      b[a]! += 1;
    } else if (config.includeDraws) {
      b[h]! += config.drawWeight;
      b[a]! += config.drawWeight;
    }
  }

  for (let i = 0; i < n; i += 1) {
    let offDiagSum = 0;
    for (let j = 0; j < n; j += 1) {
      offDiagSum += c[i]![j]!;
    }
    c[i]![i] = Math.abs(offDiagSum) + 2;
  }

  const rhs = b.map((value) => 1 + value * 0.5);
  const ratings = solveLinearSystem(c, rhs);

  const rows: TeamStrengthRating[] = teams
    .map((teamId, i) => ({
      teamId,
      rating: ratings[i]!,
      offence: null,
      defence: null,
    }))
    .sort((a, b) => b.rating - a.rating);

  return {
    method: "colley",
    teams: rows,
    byTeamId: new Map(rows.map((row) => [row.teamId, row])),
    matchesUsed: matches.length,
  };
}
