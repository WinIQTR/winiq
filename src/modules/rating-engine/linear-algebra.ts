/**
 * Tiny dense linear algebra helpers for Massey / Colley (no numpy).
 */

export function solveLinearSystem(
  matrix: number[][],
  vector: number[],
): number[] {
  const n = vector.length;
  if (matrix.length !== n || matrix.some((row) => row.length !== n)) {
    throw new Error("Matrix and vector dimensions must match.");
  }

  const a = matrix.map((row, i) => [...row, vector[i]!]);

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(a[row]![col]!) > Math.abs(a[pivot]![col]!)) {
        pivot = row;
      }
    }
    if (Math.abs(a[pivot]![col]!) < 1e-12) {
      throw new Error("Singular linear system.");
    }
    if (pivot !== col) {
      const swap = a[col]!;
      a[col] = a[pivot]!;
      a[pivot] = swap;
    }

    const pivotValue = a[col]![col]!;
    for (let j = col; j <= n; j += 1) {
      a[col]![j]! /= pivotValue;
    }

    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = a[row]![col]!;
      for (let j = col; j <= n; j += 1) {
        a[row]![j]! -= factor * a[col]![j]!;
      }
    }
  }

  return a.map((row) => row[n]!);
}

/**
 * Least squares via normal equations: solve (AᵀA)x = Aᵀb.
 * Used by Massey (over-determined by the Σr=0 constraint row).
 */
export function leastSquares(
  design: number[][],
  observations: number[],
): number[] {
  const rows = design.length;
  const cols = design[0]?.length ?? 0;
  if (rows === 0 || cols === 0 || observations.length !== rows) {
    throw new Error("Invalid least-squares dimensions.");
  }

  const ata: number[][] = Array.from({ length: cols }, () =>
    Array.from({ length: cols }, () => 0),
  );
  const atb: number[] = Array.from({ length: cols }, () => 0);

  for (let i = 0; i < rows; i += 1) {
    const row = design[i]!;
    const yi = observations[i]!;
    for (let j = 0; j < cols; j += 1) {
      atb[j]! += row[j]! * yi;
      for (let k = 0; k < cols; k += 1) {
        ata[j]![k]! += row[j]! * row[k]!;
      }
    }
  }

  return solveLinearSystem(ata, atb);
}
