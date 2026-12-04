/**
 * Shared fixture / rating types for Pi · Massey · Colley ports
 * (penaltyblog reference formulas — TypeScript in-repo, no Python vendor).
 */

export type StrengthMatchInput = {
  matchId?: number | string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  kickoffAt?: Date;
};

export type TeamStrengthRating = {
  teamId: string;
  rating: number;
  /** Massey offence component (null for Pi / Colley). */
  offence: number | null;
  /** Massey defence component (null for Pi / Colley). */
  defence: number | null;
  homeRating?: number;
  awayRating?: number;
};

export type StrengthRatingMethod = "pi" | "massey" | "colley";

export type StrengthRatingTable = {
  method: StrengthRatingMethod;
  teams: TeamStrengthRating[];
  byTeamId: Map<string, TeamStrengthRating>;
  matchesUsed: number;
};
