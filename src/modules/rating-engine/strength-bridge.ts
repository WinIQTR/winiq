/**
 * Map Massey offence / defence (or Pi average) into mild Poisson λ multipliers.
 * Keeps adjustments bounded — no fake data, only real finished-match ratings.
 */

import type { StrengthRatingTable } from "./strength-types";

export type StrengthLambdaAdjustment = {
  homeAttackMultiplier: number;
  awayAttackMultiplier: number;
  homeDefenceMultiplier: number;
  awayDefenceMultiplier: number;
  method: StrengthRatingTable["method"] | "none";
  available: boolean;
};

const MIN_MULT = 0.82;
const MAX_MULT = 1.22;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function softScale(delta: number, scale: number): number {
  return clamp(Math.exp(delta / scale), MIN_MULT, MAX_MULT);
}

/**
 * Convert rating table rows into attack/defence λ multipliers for a fixture.
 * Prefer Massey offence/defence when present; fall back to Pi/Colley rating delta.
 */
export function strengthLambdaAdjustment(options: {
  table: StrengthRatingTable | null | undefined;
  homeTeamId: string;
  awayTeamId: string;
}): StrengthLambdaAdjustment {
  const empty: StrengthLambdaAdjustment = {
    homeAttackMultiplier: 1,
    awayAttackMultiplier: 1,
    homeDefenceMultiplier: 1,
    awayDefenceMultiplier: 1,
    method: "none",
    available: false,
  };

  const table = options.table;
  if (!table || table.teams.length < 2) return empty;

  const home = table.byTeamId.get(options.homeTeamId);
  const away = table.byTeamId.get(options.awayTeamId);
  if (!home || !away) return empty;

  if (
    table.method === "massey" &&
    home.offence != null &&
    home.defence != null &&
    away.offence != null &&
    away.defence != null
  ) {
    // Higher offence → higher scoring λ; higher defence rating in Massey
    // is the defensive component of rating (r = o − d in penaltyblog split),
    // so larger d means stronger defence → lower opponent λ.
    return {
      homeAttackMultiplier: softScale(home.offence - away.offence, 1.35),
      awayAttackMultiplier: softScale(away.offence - home.offence, 1.35),
      homeDefenceMultiplier: softScale(away.defence - home.defence, 1.35),
      awayDefenceMultiplier: softScale(home.defence - away.defence, 1.35),
      method: "massey",
      available: true,
    };
  }

  const delta = home.rating - away.rating;
  const scale = table.method === "colley" ? 0.25 : 0.55;
  const homeBoost = softScale(delta, scale);
  const awayBoost = softScale(-delta, scale);

  return {
    homeAttackMultiplier: homeBoost,
    awayAttackMultiplier: awayBoost,
    homeDefenceMultiplier: awayBoost,
    awayDefenceMultiplier: homeBoost,
    method: table.method,
    available: true,
  };
}

export function applyStrengthToLambdas(options: {
  homeLambda: number;
  awayLambda: number;
  adjustment: StrengthLambdaAdjustment;
}): { homeLambda: number; awayLambda: number } {
  if (!options.adjustment.available) {
    return {
      homeLambda: options.homeLambda,
      awayLambda: options.awayLambda,
    };
  }

  return {
    homeLambda:
      options.homeLambda *
      options.adjustment.homeAttackMultiplier *
      options.adjustment.awayDefenceMultiplier,
    awayLambda:
      options.awayLambda *
      options.adjustment.awayAttackMultiplier *
      options.adjustment.homeDefenceMultiplier,
  };
}
