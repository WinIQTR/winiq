/**
 * Decimal-odds helpers for Oran Araştırması.
 * American / fractional inputs are converted before compare.
 */

export function parseDecimalOdds(raw: string | number): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 1 ? raw : null;
  }

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Fractional e.g. 5/2
  if (trimmed.includes("/")) {
    const [numRaw, denRaw] = trimmed.split("/");
    const num = Number.parseFloat(numRaw);
    const den = Number.parseFloat(denRaw);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    const decimal = num / den + 1;
    return decimal > 1 ? decimal : null;
  }

  // American e.g. +150 / -110
  if (/^[+-]\d+(\.\d+)?$/.test(trimmed)) {
    const american = Number.parseFloat(trimmed);
    if (!Number.isFinite(american) || american === 0) return null;
    const decimal =
      american > 0 ? american / 100 + 1 : 100 / Math.abs(american) + 1;
    return decimal > 1 ? decimal : null;
  }

  const parsed = Number.parseFloat(trimmed.replace(",", "."));
  return Number.isFinite(parsed) && parsed > 1 ? parsed : null;
}

export function impliedFromDecimal(decimalOdds: number): number {
  if (!(decimalOdds > 1)) {
    throw new Error(`invalid decimal odds: ${decimalOdds}`);
  }
  return 1 / decimalOdds;
}

/** Normalize mutually exclusive implied probs by bookmaker overround. */
export function normalizeImpliedByBookMargin(
  decimalOdds: readonly number[],
): number[] {
  const implied = decimalOdds.map(impliedFromDecimal);
  const total = implied.reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) {
    throw new Error("implied total must be positive");
  }
  return implied.map((value) => value / total);
}

export function round(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function normalizeLine(line: number | null | undefined): number | null {
  if (line === null || line === undefined) return null;
  if (!Number.isFinite(line)) return null;
  return round(line, 3);
}

export function linesEqual(
  a: number | null | undefined,
  b: number | null | undefined,
): boolean {
  const left = normalizeLine(a ?? null);
  const right = normalizeLine(b ?? null);
  if (left === null && right === null) return true;
  if (left === null || right === null) return false;
  return Math.abs(left - right) < 1e-9;
}

export function comparisonKey(parts: {
  matchId: number;
  marketKey: string;
  selectionKey: string;
  line: number | null;
}): string {
  const linePart =
    parts.line === null || parts.line === undefined
      ? "noline"
      : String(normalizeLine(parts.line));
  return [
    parts.matchId,
    parts.marketKey.trim().toLowerCase(),
    parts.selectionKey.trim().toLowerCase(),
    linePart,
  ].join("|");
}

/**
 * Prisma unique contract for OddsSnapshot upsert
 * (matchId + bookmakerId + sourceUpdatedAt).
 */
export function oddsSnapshotUniqueKey(parts: {
  matchId: number;
  bookmakerId: number;
  sourceUpdatedAt: Date | string;
}): string {
  const at =
    parts.sourceUpdatedAt instanceof Date
      ? parts.sourceUpdatedAt.toISOString()
      : new Date(parts.sourceUpdatedAt).toISOString();
  return `${parts.matchId}|${parts.bookmakerId}|${at}`;
}
