import {
  passesEvalFilter,
  type EvalFilter,
} from "@/lib/eval-filter";

/** Minimum model-% chips: All (null) or ≥N%. */
export const SPECIAL_PROB_MIN_CHIPS = [50, 60, 70, 80, 90, 100] as const;
export type SpecialProbMinChip = (typeof SPECIAL_PROB_MIN_CHIPS)[number];

/**
 * Special List floor: only show fair odds strictly after 1.10
 * (excludes 1.01 … 1.10). Applies even when the odds chip is “All”.
 */
export const SPECIAL_ODDS_FLOOR_EXCLUSIVE = 1.1;

export const SPECIAL_ODDS_BANDS = [
  /** >1.10 and <1.20 (id kept as lt120 for existing query URLs). */
  { id: "lt120", min: 1.1, max: 1.2, minExclusive: true },
  { id: "120_160", min: 1.2, max: 1.6, minExclusive: false },
  { id: "160_190", min: 1.6, max: 1.9, minExclusive: false },
  { id: "190_250", min: 1.9, max: 2.5, minExclusive: false },
  { id: "250_300", min: 2.5, max: 3.0, minExclusive: false },
  { id: "300p", min: 3.0, max: null, minExclusive: false },
] as const;

export type SpecialOddsBandId = (typeof SPECIAL_ODDS_BANDS)[number]["id"];

export function passesSpecialOddsFloor(fairOdds: number): boolean {
  return Number.isFinite(fairOdds) && fairOdds > SPECIAL_ODDS_FLOOR_EXCLUSIVE;
}

export function parseSpecialProbMin(value?: string | null): SpecialProbMinChip | null {
  const n = Number(value);
  return (SPECIAL_PROB_MIN_CHIPS as readonly number[]).includes(n)
    ? (n as SpecialProbMinChip)
    : null;
}

export function parseSpecialOddsBand(value?: string | null): SpecialOddsBandId | null {
  return SPECIAL_ODDS_BANDS.some((band) => band.id === value)
    ? (value as SpecialOddsBandId)
    : null;
}

export function matchesOddsBand(fairOdds: number, bandId: SpecialOddsBandId): boolean {
  const band = SPECIAL_ODDS_BANDS.find((item) => item.id === bandId);
  if (!band || !passesSpecialOddsFloor(fairOdds)) return false;
  const aboveMin =
    band.min == null
      ? true
      : band.minExclusive
        ? fairOdds > band.min
        : fairOdds >= band.min;
  const belowMax = band.max == null ? true : fairOdds < band.max;
  return aboveMin && belowMax;
}

/** Map Special List chips onto the shared EvalFilter shape. */
export function specialChipsToEvalFilter(options: {
  probMin?: SpecialProbMinChip | null;
  oddsBand?: SpecialOddsBandId | null;
}): EvalFilter {
  const band =
    options.oddsBand != null
      ? SPECIAL_ODDS_BANDS.find((item) => item.id === options.oddsBand)
      : null;
  return {
    outcome: null,
    minOdds: band?.min ?? SPECIAL_ODDS_FLOOR_EXCLUSIVE,
    minOddsInclusive: band ? !band.minExclusive : false,
    maxOdds: band?.max ?? null,
    maxOddsInclusive: false,
    minProbability: options.probMin ?? null,
    maxProbability: null,
  };
}

/** Apply chip filters after candidates are built (EvalFilter-backed). */
export function applySpecialChipFilters<
  T extends { fairOdds: number; probability: number },
>(
  candidates: T[],
  options: {
    probMin?: SpecialProbMinChip | null;
    oddsBand?: SpecialOddsBandId | null;
  },
): T[] {
  const filter = specialChipsToEvalFilter(options);
  return candidates.filter((row) =>
    passesEvalFilter(
      {
        odds: row.fairOdds,
        probability: row.probability,
      },
      filter,
    ),
  );
}
