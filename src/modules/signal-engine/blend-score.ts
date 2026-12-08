import type { SignalWeightKey } from "./constants";
import { SIGNAL_DEFAULT_WEIGHTS } from "./constants";
import { clamp, resolveSignalWeights, round } from "./normalize";
import type { SignalBlendResult, SignalComponent } from "./types";

export type RawSignalInput = {
  key: SignalWeightKey;
  value: number | null;
  available: boolean;
  note?: string;
};

export function blendSignalScore(options: {
  inputs: RawSignalInput[];
  leagueMatches: number;
  homeVenueMatches: number;
  awayVenueMatches: number;
  minLeagueMatches: number;
  minVenueMatches: number;
}): SignalBlendResult {
  const availability: Partial<Record<SignalWeightKey, boolean>> = {};
  for (const input of options.inputs) {
    availability[input.key] = input.available && input.value !== null;
  }

  const weights = resolveSignalWeights(availability);
  const components: SignalComponent[] = options.inputs.map((input) => ({
    key: input.key,
    value: input.value,
    available: Boolean(availability[input.key]),
    weight: weights[input.key] ?? 0,
    note: input.note,
  }));

  let positive = 0;
  let positiveWeight = 0;
  for (const component of components) {
    if (component.key === "uncertainty") continue;
    if (!component.available || component.value === null || component.weight <= 0) {
      continue;
    }
    positive += component.value * component.weight;
    positiveWeight += component.weight;
  }

  const base =
    positiveWeight > 0 ? positive / positiveWeight : 0.5;

  const uncertaintyComponent = components.find((c) => c.key === "uncertainty");
  const uncertainty =
    uncertaintyComponent?.available && uncertaintyComponent.value !== null
      ? uncertaintyComponent.value * (weights.uncertainty ?? SIGNAL_DEFAULT_WEIGHTS.uncertainty)
      : 0;

  // Uncertainty pulls score toward 0.5 (less conviction), not toward away.
  const score = round(clamp(base + (0.5 - base) * uncertainty * 2, 0, 1), 4);
  const edge = round(clamp((score - 0.5) * 2, -1, 1), 4);

  const samplePass =
    options.leagueMatches >= options.minLeagueMatches &&
    options.homeVenueMatches >= options.minVenueMatches &&
    options.awayVenueMatches >= options.minVenueMatches;

  const pluggedSignals = components
    .filter((c) => c.available && c.key !== "uncertainty")
    .map((c) => c.key);

  const warnings: string[] = [];
  if (!samplePass) {
    warnings.push(
      `Signal sample gate: league=${options.leagueMatches} (min ${options.minLeagueMatches}), ` +
        `homeVenue=${options.homeVenueMatches}, awayVenue=${options.awayVenueMatches} ` +
        `(min ${options.minVenueMatches}) — WATCH / non-publish.`,
    );
  }

  for (const component of components) {
    if (!component.available && component.note) {
      warnings.push(component.note);
    }
  }

  return {
    score,
    edge,
    components,
    weights,
    gates: {
      samplePass,
      leagueMatches: options.leagueMatches,
      homeVenueMatches: options.homeVenueMatches,
      awayVenueMatches: options.awayVenueMatches,
      publishWatch: !samplePass,
    },
    pluggedSignals,
    warnings,
  };
}
