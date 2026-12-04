/**
 * Pi-Rating system (Constantinou & Fenton).
 * Reference: penaltyblog/ratings/pi.py — MIT formula port, no package fork.
 */

import type {
  StrengthMatchInput,
  StrengthRatingTable,
  TeamStrengthRating,
} from "./strength-types";

export type PiRatingConfig = {
  alpha: number;
  beta: number;
  k: number;
  sigma: number;
};

export const DEFAULT_PI_RATING_CONFIG: PiRatingConfig = {
  alpha: 0.15,
  beta: 0.1,
  k: 0.75,
  sigma: 1,
};

type PiState = { home: number; away: number };

export type PiPreMatch = {
  matchId: number | string | undefined;
  homeTeamId: string;
  awayTeamId: string;
  homeHomePre: number;
  homeAwayPre: number;
  awayHomePre: number;
  awayAwayPre: number;
  expectedGoalDifference: number;
};

function normalCdf(x: number): number {
  // Abramowitz & Stegun 7.1.26 approximation via erf.
  const z = x / Math.SQRT2;
  const sign = z < 0 ? -1 : 1;
  const abs = Math.abs(z);
  const t = 1 / (1 + 0.3275911 * abs);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf =
    1 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp(-abs * abs);
  return 0.5 * (1 + sign * erf);
}

export function diminishingError(error: number, k: number): number {
  return error / (1 + k * Math.abs(error));
}

export function computeChronologicalPi(
  matches: readonly StrengthMatchInput[],
  config: PiRatingConfig = DEFAULT_PI_RATING_CONFIG,
): {
  preMatch: PiPreMatch[];
  finalRatings: Map<string, PiState>;
  table: StrengthRatingTable;
} {
  const ratings = new Map<string, PiState>();
  const get = (id: string): PiState => {
    const existing = ratings.get(id);
    if (existing) return existing;
    const fresh = { home: 0, away: 0 };
    ratings.set(id, fresh);
    return fresh;
  };

  const ordered = [...matches].sort((a, b) => {
    const at = a.kickoffAt?.getTime() ?? 0;
    const bt = b.kickoffAt?.getTime() ?? 0;
    return at - bt;
  });

  const preMatch: PiPreMatch[] = [];

  for (const match of ordered) {
    const home = get(match.homeTeamId);
    const away = get(match.awayTeamId);
    const expectedGoalDifference = home.home - away.away;

    preMatch.push({
      matchId: match.matchId,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeHomePre: home.home,
      homeAwayPre: home.away,
      awayHomePre: away.home,
      awayAwayPre: away.away,
      expectedGoalDifference,
    });

    const observed = match.homeScore - match.awayScore;
    const adjusted = diminishingError(
      observed - expectedGoalDifference,
      config.k,
    );

    home.home += config.alpha * adjusted;
    home.away += config.beta * adjusted;
    away.home -= config.beta * adjusted;
    away.away -= config.alpha * adjusted;
  }

  const teams: TeamStrengthRating[] = [...ratings.entries()]
    .map(([teamId, state]) => ({
      teamId,
      rating: (state.home + state.away) / 2,
      offence: null,
      defence: null,
      homeRating: state.home,
      awayRating: state.away,
    }))
    .sort((a, b) => b.rating - a.rating);

  return {
    preMatch,
    finalRatings: ratings,
    table: {
      method: "pi",
      teams,
      byTeamId: new Map(teams.map((row) => [row.teamId, row])),
      matchesUsed: ordered.length,
    },
  };
}

export function piMatchProbabilities(
  homeHomeRating: number,
  awayAwayRating: number,
  config: PiRatingConfig = DEFAULT_PI_RATING_CONFIG,
): { home: number; draw: number; away: number } {
  const expectedDiff = homeHomeRating - awayAwayRating;
  const drawMargin = 0.5;
  const sigma = Math.max(config.sigma, 1e-6);

  const draw =
    normalCdf((drawMargin - expectedDiff) / sigma) -
    normalCdf((-drawMargin - expectedDiff) / sigma);
  const home = 1 - normalCdf((drawMargin - expectedDiff) / sigma);
  const away = normalCdf((-drawMargin - expectedDiff) / sigma);

  const total = home + draw + away;
  if (total <= 0) {
    return { home: 1 / 3, draw: 1 / 3, away: 1 / 3 };
  }
  return {
    home: home / total,
    draw: draw / total,
    away: away / total,
  };
}
