import type { OutcomeProbabilities } from "@/modules/probability-engine";

/**
 * Soft temperature scaling (tikaml T≈0.90 idea).
 * T < 1 sharpens peaks slightly; T > 1 flattens toward uniform.
 * Applied after bucket calibration / before rating blend.
 */
export const DEFAULT_PROBABILITY_TEMPERATURE = 0.92;

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function applyTemperatureScaling(options: {
  probabilities: OutcomeProbabilities;
  temperature?: number;
}): {
  probabilities: OutcomeProbabilities;
  temperature: number;
  applied: boolean;
} {
  const temperature = options.temperature ?? DEFAULT_PROBABILITY_TEMPERATURE;

  if (
    !Number.isFinite(temperature) ||
    temperature <= 0 ||
    Math.abs(temperature - 1) < 0.001
  ) {
    return {
      probabilities: options.probabilities,
      temperature: 1,
      applied: false,
    };
  }

  const logits = {
    home: options.probabilities.home / 100,
    draw: options.probabilities.draw / 100,
    away: options.probabilities.away / 100,
  };

  const powered = {
    home: Math.pow(Math.max(logits.home, 1e-6), 1 / temperature),
    draw: Math.pow(Math.max(logits.draw, 1e-6), 1 / temperature),
    away: Math.pow(Math.max(logits.away, 1e-6), 1 / temperature),
  };

  const total = powered.home + powered.draw + powered.away;
  if (!Number.isFinite(total) || total <= 0) {
    return {
      probabilities: options.probabilities,
      temperature,
      applied: false,
    };
  }

  const home = round((powered.home / total) * 100);
  const draw = round((powered.draw / total) * 100);
  const away = round(100 - home - draw);

  return {
    probabilities: { home, draw, away },
    temperature,
    applied: true,
  };
}

/**
 * Shrink 1X2 toward uniform when league sample is thin
 * (yukunai / theopenmodel safety-shrink idea).
 */
export function applyThinDataShrink(options: {
  probabilities: OutcomeProbabilities;
  leagueMatches: number;
  fullStrengthAt?: number;
}): {
  probabilities: OutcomeProbabilities;
  shrinkWeight: number;
  applied: boolean;
} {
  const fullStrengthAt = options.fullStrengthAt ?? 40;
  const confidence = Math.min(
    1,
    Math.max(0, options.leagueMatches / fullStrengthAt),
  );
  const shrinkWeight = round(1 - confidence, 3);

  if (shrinkWeight <= 0.02) {
    return {
      probabilities: options.probabilities,
      shrinkWeight: 0,
      applied: false,
    };
  }

  const uniform = 100 / 3;
  const blend = (value: number) =>
    value * (1 - shrinkWeight) + uniform * shrinkWeight;

  const home = round(blend(options.probabilities.home));
  const draw = round(blend(options.probabilities.draw));
  const away = round(100 - home - draw);

  return {
    probabilities: { home, draw, away },
    shrinkWeight,
    applied: true,
  };
}
