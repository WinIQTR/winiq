import {
  applyTemperatureScaling,
  applyThinDataShrink,
} from "./temperature-scale";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

const base = { home: 55, draw: 25, away: 20 };

const sharpened = applyTemperatureScaling({
  probabilities: base,
  temperature: 0.85,
});
assert(sharpened.applied, "temperature should apply");
assert(
  sharpened.probabilities.home > base.home,
  "T<1 should raise the favourite share",
);

const flat = applyTemperatureScaling({
  probabilities: base,
  temperature: 1.2,
});
assert(flat.probabilities.home < base.home, "T>1 should flatten the favourite");

const thin = applyThinDataShrink({
  probabilities: base,
  leagueMatches: 5,
  fullStrengthAt: 40,
});
assert(thin.applied, "thin data shrink should apply");
assert(thin.probabilities.home < base.home, "shrink pulls favourite down");
assert(thin.shrinkWeight > 0.5, "5/40 samples → strong shrink");

const full = applyThinDataShrink({
  probabilities: base,
  leagueMatches: 80,
  fullStrengthAt: 40,
});
assert(!full.applied, "ample samples skip shrink");

console.log("temperature-scale.selftest: ok");
