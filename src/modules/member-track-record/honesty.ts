/**
 * Member-facing honesty metrics (Open Model / TipsAudit style).
 * Pure functions over published SmartPick rows — no fake baselines.
 */

export type HonestyPickSample = {
  /** Model probability of the published pick (0–1). */
  probability: number;
  /** Settled outcome; voids excluded from scoring. */
  won: boolean;
};

export type HonestyCalibrationBin = {
  label: string;
  min: number;
  max: number;
  samples: number;
  meanPredicted: number | null;
  observedHitRate: number | null;
  /** observed − predicted, percentage points. */
  gapPp: number | null;
};

export type MemberHonestyReport = {
  settled: number;
  hits: number;
  misses: number;
  hitRate: number | null;
  /** Binary Brier on pick probability (lower better). */
  brier: number | null;
  /** Expected calibration error across bins (0–1). */
  ece: number | null;
  /** Clear favourites: p ≥ 0.50. */
  favouriteSamples: number;
  favouriteHits: number;
  favouriteHitRate: number | null;
  calibration: HonestyCalibrationBin[];
  /** Honest copy keys for UI (dictionary EN sources). */
  disclaimerKey: "Past results do not guarantee future accuracy.";
};

export const MEMBER_HONESTY_EDGES = [
  0.0, 0.45, 0.5, 0.55, 0.6, 0.7, 0.8, 1.01,
] as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Accept 0–1 or legacy 0–100 percentages. */
export function normalizePickProbability(raw: number | null | undefined): number | null {
  if (raw == null || !Number.isFinite(raw)) return null;
  if (raw > 1 && raw <= 100) return clamp01(raw / 100);
  if (raw < 0 || raw > 1) return null;
  return raw;
}

export function binaryPickBrier(probability: number, won: boolean): number {
  const y = won ? 1 : 0;
  return (clamp01(probability) - y) ** 2;
}

export function buildMemberPickCalibration(
  samples: readonly HonestyPickSample[],
  edges: readonly number[] = MEMBER_HONESTY_EDGES,
): HonestyCalibrationBin[] {
  const bins = edges.slice(0, -1).map((min, index) => ({
    min,
    max: edges[index + 1]!,
    samples: 0,
    predictedSum: 0,
    hits: 0,
  }));

  for (const sample of samples) {
    const p = clamp01(sample.probability);
    for (const bin of bins) {
      if (p >= bin.min && p < bin.max) {
        bin.samples += 1;
        bin.predictedSum += p;
        if (sample.won) bin.hits += 1;
        break;
      }
    }
  }

  return bins.map((bin) => {
    const meanPredicted = bin.samples > 0 ? bin.predictedSum / bin.samples : null;
    const observedHitRate = bin.samples > 0 ? bin.hits / bin.samples : null;
    return {
      label: `${(bin.min * 100).toFixed(0)}–${(Math.min(bin.max, 1) * 100).toFixed(0)}%`,
      min: bin.min,
      max: bin.max,
      samples: bin.samples,
      meanPredicted,
      observedHitRate,
      gapPp:
        meanPredicted !== null && observedHitRate !== null
          ? (observedHitRate - meanPredicted) * 100
          : null,
    };
  });
}

export function expectedCalibrationError(
  bins: readonly HonestyCalibrationBin[],
): number | null {
  const total = bins.reduce((sum, bin) => sum + bin.samples, 0);
  if (total <= 0) return null;
  let weighted = 0;
  for (const bin of bins) {
    if (
      bin.samples <= 0 ||
      bin.meanPredicted === null ||
      bin.observedHitRate === null
    ) {
      continue;
    }
    weighted +=
      (bin.samples / total) * Math.abs(bin.observedHitRate - bin.meanPredicted);
  }
  return weighted;
}

export function buildMemberHonestyReport(
  samples: readonly HonestyPickSample[],
): MemberHonestyReport {
  const settled = samples.length;
  const hits = samples.filter((sample) => sample.won).length;
  const misses = settled - hits;

  let brierSum = 0;
  let favouriteSamples = 0;
  let favouriteHits = 0;
  for (const sample of samples) {
    brierSum += binaryPickBrier(sample.probability, sample.won);
    if (sample.probability >= 0.5) {
      favouriteSamples += 1;
      if (sample.won) favouriteHits += 1;
    }
  }

  const calibration = buildMemberPickCalibration(samples);

  return {
    settled,
    hits,
    misses,
    hitRate: settled > 0 ? hits / settled : null,
    brier: settled > 0 ? brierSum / settled : null,
    ece: expectedCalibrationError(calibration),
    favouriteSamples,
    favouriteHits,
    favouriteHitRate:
      favouriteSamples > 0 ? favouriteHits / favouriteSamples : null,
    calibration,
    disclaimerKey: "Past results do not guarantee future accuracy.",
  };
}
