import type { RollingFormStats } from "@/modules/match-context-engine";

export const MATCH_DATA_UNAVAILABLE = "Data not available";

/** Display helper: keep 1X2 bars summing to 100 without inventing new model output. */
export function normalizeDisplayProbabilities(
  home: number,
  draw: number,
  away: number,
): { home: number; draw: number; away: number; sum: number } {
  const raw = [home, draw, away].map((value) =>
    Number.isFinite(value) && value >= 0 ? value : 0,
  ) as [number, number, number];
  const sum = raw[0] + raw[1] + raw[2];
  if (sum <= 0) {
    return { home: 0, draw: 0, away: 0, sum: 0 };
  }
  const scale = 100 / sum;
  const scaled = raw.map((value) => Math.round(value * scale * 10) / 10) as [
    number,
    number,
    number,
  ];
  const drift =
    Math.round((scaled[0] + scaled[1] + scaled[2]) * 10) / 10 - 100;
  if (Math.abs(drift) >= 0.05) {
    const maxIndex = scaled.indexOf(Math.max(...scaled));
    scaled[maxIndex] = Math.round((scaled[maxIndex] - drift) * 10) / 10;
  }
  return { home: scaled[0], draw: scaled[1], away: scaled[2], sum: 100 };
}

export function pickFormWindow(
  forms: readonly RollingFormStats[] | null | undefined,
  window: number,
): RollingFormStats | null {
  if (!forms?.length) return null;
  return forms.find((row) => row.window === window) ?? null;
}
