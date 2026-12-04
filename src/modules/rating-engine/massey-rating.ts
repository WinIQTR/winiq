/**
 * Massey ratings (point-spread linear system + offence/defence split).
 * Reference: penaltyblog/ratings/massey.py — MIT formula port.
 */

import { leastSquares, solveLinearSystem } from "./linear-algebra";
import type {
  StrengthMatchInput,
  StrengthRatingTable,
  TeamStrengthRating,
} from "./strength-types";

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

export function computeMasseyRatings(
  matches: readonly StrengthMatchInput[],
): StrengthRatingTable {
  if (matches.length === 0) {
    return {
      method: "massey",
      teams: [],
      byTeamId: new Map(),
      matchesUsed: 0,
    };
  }

  const teams = uniqueSortedTeamIds(matches);
  const n = teams.length;
  const index = new Map(teams.map((id, i) => [id, i]));

  const m: number[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0),
  );
  const goalDiff = Array.from({ length: n }, () => 0);
  const goalsFor = Array.from({ length: n }, () => 0);
  const games: number[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0),
  );

  for (const match of matches) {
    const h = index.get(match.homeTeamId)!;
    const a = index.get(match.awayTeamId)!;
    m[h]![a]! -= 1;
    m[a]![h]! -= 1;
    games[h]![a]! += 1;
    games[a]![h]! += 1;
    goalDiff[h]! += match.homeScore - match.awayScore;
    goalDiff[a]! += match.awayScore - match.homeScore;
    goalsFor[h]! += match.homeScore;
    goalsFor[a]! += match.awayScore;
  }

  for (let i = 0; i < n; i += 1) {
    let offDiag = 0;
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      offDiag += m[i]![j]!;
    }
    m[i]![i] = Math.abs(offDiag);
  }

  // Append Σ ratings = 0 constraint (penaltyblog vstack of ones).
  const design = m.map((row) => [...row]);
  design.push(Array.from({ length: n }, () => 1));
  const observations = [...goalDiff, 0];
  const ratings = leastSquares(design, observations);

  const t: number[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0),
  );
  for (let i = 0; i < n; i += 1) {
    let rowSum = 0;
    for (let j = 0; j < n; j += 1) {
      t[i]![j] = games[i]![j]!;
      rowSum += games[i]![j]!;
    }
    t[i]![i] = rowSum;
  }

  const trMinusF = ratings.map((r, i) => t[i]![i]! * r - goalsFor[i]!);
  const defence = solveLinearSystem(t, trMinusF);
  const offence = ratings.map((r, i) => r - defence[i]!);

  const rows: TeamStrengthRating[] = teams
    .map((teamId, i) => ({
      teamId,
      rating: ratings[i]!,
      offence: offence[i]!,
      defence: defence[i]!,
    }))
    .sort((a, b) => b.rating - a.rating);

  return {
    method: "massey",
    teams: rows,
    byTeamId: new Map(rows.map((row) => [row.teamId, row])),
    matchesUsed: matches.length,
  };
}
