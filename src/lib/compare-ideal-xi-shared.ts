/**
 * Pure Ideal / probable XI helpers for the dual-team compare page.
 * Neon ratings + form series only — never invent Sofascore scores.
 */

import { FORM_TREND_MIN_MATCHES } from "@/lib/player-hub-shared";
import {
  isSquadStarPlayer,
  type TeamHubXiBundle,
  type TeamHubXiSlot,
} from "@/lib/team-hub-shared";

export type CompareFormTrend = "up" | "down" | "steady" | null;

export type CompareIdealXiPlayer = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  position: string;
  shirtNumber: number | null;
  captain: boolean;
  injured: boolean;
  /** Season / XI average rating from Neon — null when missing. */
  averageRating: number | null;
  /** Rising / falling / steady from recent rated matches; null when series too short. */
  formTrend: CompareFormTrend;
  /** Rated match rows used for the trend (honest empty when 0). */
  formSampleSize: number;
  star: boolean;
};

export type CompareIdealXiSide = {
  teamId: number;
  teamName: string;
  logoUrl: string | null;
  source: "lineup" | "season" | null;
  formation: string | null;
  matchId: number | null;
  starters: CompareIdealXiPlayer[];
};

export type CompareIdealXiBundle = {
  home: CompareIdealXiSide;
  away: CompareIdealXiSide;
  /** True when at least one side has an XI with ≥8 starters. */
  hasData: boolean;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return round2(values.reduce((sum, v) => sum + v, 0) / values.length);
}

/**
 * Form trend from newest-first rating series (PlayerMatchPerformance).
 * Same thresholds as player-form-engine: needs 6 rated matches (last3 vs previous3).
 */
export function formTrendFromRatings(
  ratingsNewestFirst: number[],
): { trend: CompareFormTrend; sampleSize: number } {
  const ratings = ratingsNewestFirst.filter(
    (r) => Number.isFinite(r) && r > 0 && r <= 10,
  );
  const sampleSize = ratings.length;
  if (sampleSize < FORM_TREND_MIN_MATCHES) {
    return { trend: null, sampleSize };
  }

  const last3 = average(ratings.slice(0, 3));
  const previous3 = average(ratings.slice(3, 6));
  if (last3 == null || previous3 == null) {
    return { trend: null, sampleSize };
  }

  const change = round2(last3 - previous3);
  if (change >= 0.25) return { trend: "up", sampleSize };
  if (change <= -0.25) return { trend: "down", sampleSize };
  return { trend: "steady", sampleSize };
}

export function enrichXiPlayer(
  slot: TeamHubXiSlot,
  ratingsNewestFirst: number[] = [],
): CompareIdealXiPlayer {
  const { trend, sampleSize } = formTrendFromRatings(ratingsNewestFirst);
  return {
    playerId: slot.playerId,
    name: slot.name,
    photoUrl: slot.photoUrl,
    position: slot.position,
    shirtNumber: slot.shirtNumber,
    captain: slot.captain,
    injured: slot.injured,
    averageRating: slot.averageRating,
    formTrend: trend,
    formSampleSize: sampleSize,
    star: isSquadStarPlayer({
      averageRating: slot.averageRating,
      goals: slot.goals,
      assists: slot.assists,
    }),
  };
}

export function buildCompareIdealXiSide(options: {
  teamId: number;
  teamName: string;
  logoUrl: string | null;
  xi: TeamHubXiBundle | null;
  /** Map playerId → newest-first rating series. */
  ratingsByPlayerId?: Map<number, number[]>;
}): CompareIdealXiSide {
  const xi = options.xi;
  const ratingsByPlayerId = options.ratingsByPlayerId ?? new Map();
  if (!xi || xi.starters.length < 8) {
    return {
      teamId: options.teamId,
      teamName: options.teamName,
      logoUrl: options.logoUrl,
      source: null,
      formation: null,
      matchId: null,
      starters: [],
    };
  }

  return {
    teamId: options.teamId,
    teamName: options.teamName,
    logoUrl: options.logoUrl,
    source: xi.source,
    formation: xi.formation,
    matchId: xi.matchId,
    starters: xi.starters.map((slot) =>
      enrichXiPlayer(slot, ratingsByPlayerId.get(slot.playerId) ?? []),
    ),
  };
}

export function buildCompareIdealXiBundle(options: {
  home: Parameters<typeof buildCompareIdealXiSide>[0];
  away: Parameters<typeof buildCompareIdealXiSide>[0];
}): CompareIdealXiBundle {
  const home = buildCompareIdealXiSide(options.home);
  const away = buildCompareIdealXiSide(options.away);
  return {
    home,
    away,
    hasData: home.starters.length >= 8 || away.starters.length >= 8,
  };
}

/** Pitch row order: attack → GK (visual top → bottom). */
export function groupXiByPitchRows(
  starters: CompareIdealXiPlayer[],
): Array<{ position: string; players: CompareIdealXiPlayer[] }> {
  const order = ["FORWARD", "MIDFIELDER", "DEFENDER", "GOALKEEPER"] as const;
  return order
    .map((position) => ({
      position,
      players: starters.filter((s) => s.position === position),
    }))
    .filter((row) => row.players.length > 0);
}
