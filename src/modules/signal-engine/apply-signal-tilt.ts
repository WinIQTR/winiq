import type { OutcomeProbabilities } from "@/modules/probability-engine";

import { SIGNAL_LAMBDA_EDGE_SCALE, SIGNAL_MAX_TILT_PP } from "./constants";
import { clamp, round } from "./normalize";

function normalize(probabilities: OutcomeProbabilities): OutcomeProbabilities {
  const total = probabilities.home + probabilities.draw + probabilities.away;
  if (!Number.isFinite(total) || total <= 0) {
    return { home: 33.33, draw: 33.34, away: 33.33 };
  }
  return {
    home: (probabilities.home / total) * 100,
    draw: (probabilities.draw / total) * 100,
    away: (probabilities.away / total) * 100,
  };
}

/**
 * Soft-tilt Classic 1X2 with Signal edge.
 * Positive edge → home; max |tilt| = SIGNAL_MAX_TILT_PP.
 * Draw absorbs 30% of the shift (same spirit as rating-adjustment audit).
 */
export function tiltClassicProbabilities(
  classic: OutcomeProbabilities,
  edge: number,
  maxTiltPp = SIGNAL_MAX_TILT_PP,
): OutcomeProbabilities {
  const signed = clamp(edge, -1, 1);
  const tilt = signed * maxTiltPp;
  const toFavorite = Math.abs(tilt);
  const fromDraw = toFavorite * 0.3;
  const fromOther = toFavorite * 0.7;

  let home = classic.home;
  let draw = classic.draw;
  let away = classic.away;

  if (tilt >= 0) {
    home += toFavorite;
    draw -= fromDraw;
    away -= fromOther;
  } else {
    away += toFavorite;
    draw -= fromDraw;
    home -= fromOther;
  }

  return normalize({
    home: Math.max(1, home),
    draw: Math.max(1, draw),
    away: Math.max(1, away),
  });
}

export function adjustLambdasForSignal(options: {
  classicHome: number;
  classicAway: number;
  edge: number;
  scale?: number;
}): { home: number; away: number } {
  const scale = options.scale ?? SIGNAL_LAMBDA_EDGE_SCALE;
  const edge = clamp(options.edge, -1, 1);
  const home = clamp(
    options.classicHome * (1 + scale * edge),
    0.15,
    4.5,
  );
  const away = clamp(
    options.classicAway * (1 - scale * edge),
    0.15,
    4.5,
  );
  return {
    home: round(home, 4),
    away: round(away, 4),
  };
}

/**
 * Independent Poisson O/U 2.5 + BTTS from λ (grid truncated at 8).
 * Used so Signal markets stay on the same Poisson family as Classic.
 */
export function poissonOuBttsFromLambdas(
  lambdaHome: number,
  lambdaAway: number,
  maxGoals = 8,
): {
  over25: number;
  under25: number;
  bttsYes: number;
  bttsNo: number;
} {
  const pois = (lambda: number, k: number): number => {
    let term = Math.exp(-lambda);
    for (let i = 1; i <= k; i += 1) {
      term *= lambda / i;
    }
    return term;
  };

  let over = 0;
  let under = 0;
  let bttsYes = 0;
  let bttsNo = 0;
  let total = 0;

  for (let h = 0; h <= maxGoals; h += 1) {
    for (let a = 0; a <= maxGoals; a += 1) {
      const p = pois(lambdaHome, h) * pois(lambdaAway, a);
      total += p;
      if (h + a > 2.5) over += p;
      else under += p;
      if (h > 0 && a > 0) bttsYes += p;
      else bttsNo += p;
    }
  }

  if (total <= 0) {
    return { over25: 50, under25: 50, bttsYes: 50, bttsNo: 50 };
  }

  return {
    over25: round((over / total) * 100, 2),
    under25: round((under / total) * 100, 2),
    bttsYes: round((bttsYes / total) * 100, 2),
    bttsNo: round((bttsNo / total) * 100, 2),
  };
}

export function fairOddsFromProbability(probability: number): number | null {
  if (!Number.isFinite(probability) || probability <= 0) return null;
  return round(100 / probability, 2);
}
