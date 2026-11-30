/**
 * Lightweight Dixon–Coles tau checks (harvest default ρ = −0.12).
 * Mirrors the adjustment used in calculate-goal-probabilities.ts.
 */

function dixonColesAdjustment(options: {
  homeGoals: number;
  awayGoals: number;
  homeLambda: number;
  awayLambda: number;
  rho: number;
}): number {
  const { homeGoals, awayGoals, homeLambda, awayLambda, rho } = options;
  if (homeGoals === 0 && awayGoals === 0) {
    return Math.max(0.01, 1 - homeLambda * awayLambda * rho);
  }
  if (homeGoals === 0 && awayGoals === 1) {
    return Math.max(0.01, 1 + homeLambda * rho);
  }
  if (homeGoals === 1 && awayGoals === 0) {
    return Math.max(0.01, 1 + awayLambda * rho);
  }
  if (homeGoals === 1 && awayGoals === 1) {
    return Math.max(0.01, 1 - rho);
  }
  return 1;
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

const rho = -0.12;
const lambda = 1.4;
const mu = 1.1;

const tau00 = dixonColesAdjustment({
  homeGoals: 0,
  awayGoals: 0,
  homeLambda: lambda,
  awayLambda: mu,
  rho,
});
const tau11 = dixonColesAdjustment({
  homeGoals: 1,
  awayGoals: 1,
  homeLambda: lambda,
  awayLambda: mu,
  rho,
});
const tau10 = dixonColesAdjustment({
  homeGoals: 1,
  awayGoals: 0,
  homeLambda: lambda,
  awayLambda: mu,
  rho,
});
const independent = dixonColesAdjustment({
  homeGoals: 2,
  awayGoals: 1,
  homeLambda: lambda,
  awayLambda: mu,
  rho,
});

assert(tau00 > 1, "negative rho should lift 0-0");
assert(tau11 > 1, "negative rho should lift 1-1");
assert(tau10 < 1, "negative rho should trim 1-0");
assert(independent === 1, "other scorelines stay 1");

const zeroRho = dixonColesAdjustment({
  homeGoals: 0,
  awayGoals: 0,
  homeLambda: lambda,
  awayLambda: mu,
  rho: 0,
});
assert(zeroRho === 1, "rho=0 is independent Poisson");

console.log("dixon-coles.selftest: ok");
