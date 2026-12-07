/**
 * Pure helpers for team hub (no DB / Prisma).
 * Ideal XI / bench, skill, play style — Neon stats only, no FIFA invent.
 */

export type TeamHubXiSlot = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  position: string;
  detailedPosition: string | null;
  shirtNumber: number | null;
  starter: boolean;
  captain: boolean;
  averageRating: number | null;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  injured: boolean;
};

export type TeamHubXiBundle = {
  source: "lineup" | "season";
  formation: string | null;
  matchId: number | null;
  kickoffAt: string | null;
  starters: TeamHubXiSlot[];
  bench: TeamHubXiSlot[];
};

export type TeamHubPlayStyle = {
  labelEn: "Attacking" | "Balanced" | "Defensive";
  /** Short EN explanation built from real averages. */
  reasonEn: string;
  gfPerGame: number;
  gaPerGame: number;
  possessionAvg: number | null;
  shotsPerGame: number | null;
  sampleSize: number;
};

export type TeamHubSkill = {
  /** Mean API-Football style rating of regulars / XI — not FIFA OVR. */
  rating: number;
  sampleSize: number;
  sourceEn: "Ideal XI ratings" | "Season regulars";
};

export type IdealXiCandidate = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  position: string;
  detailedPosition: string | null;
  shirtNumber: number | null;
  starts: number;
  minutes: number;
  averageRating: number | null;
  goals: number;
  assists: number;
  injured: boolean;
};

const DEFAULT_SLOTS: Record<string, number> = {
  GOALKEEPER: 1,
  DEFENDER: 4,
  MIDFIELDER: 3,
  FORWARD: 3,
};

export function teamHubPath(teamId: number): string {
  return `/member/teams/${teamId}`;
}

/** Same star rule as Pro Oyuncu Merkezi — real Neon rating / G+A only. */
export function isSquadStarPlayer(input: {
  averageRating: number | null;
  goals: number;
  assists: number;
}): boolean {
  return (input.averageRating ?? 0) >= 7.5 || input.goals + input.assists >= 10;
}

function normalizePosition(position: string | null | undefined): string {
  if (
    position === "GOALKEEPER" ||
    position === "DEFENDER" ||
    position === "MIDFIELDER" ||
    position === "FORWARD"
  ) {
    return position;
  }
  return "UNKNOWN";
}

/** Rank candidates for Ideal XI — rating + starts + minutes + G/A; injury soft-penalized. */
export function scoreIdealXiCandidate(c: IdealXiCandidate): number {
  const rating = c.averageRating ?? 6;
  const startBonus = Math.min(Math.max(c.starts, 0), 25) * 0.04;
  const minuteBonus = Math.min(Math.max(c.minutes, 0), 2_000) / 2_000;
  const gaBonus = (Math.max(c.goals, 0) + Math.max(c.assists, 0)) * 0.06;
  const injuryPenalty = c.injured ? -1.5 : 0;
  return rating + startBonus + minuteBonus + gaBonus + injuryPenalty;
}

function toSlot(c: IdealXiCandidate, starter: boolean): TeamHubXiSlot {
  return {
    playerId: c.playerId,
    name: c.name,
    photoUrl: c.photoUrl,
    position: normalizePosition(c.position),
    detailedPosition: c.detailedPosition,
    shirtNumber: c.shirtNumber,
    starter,
    captain: false,
    averageRating: c.averageRating,
    starts: c.starts,
    minutes: c.minutes,
    goals: c.goals,
    assists: c.assists,
    injured: c.injured,
  };
}

/**
 * Pick a 1-4-3-3 Ideal XI from season stats when lineup data is thin.
 * Unknown-position players fill remaining holes by score.
 */
export function pickIdealXiFromSeason(
  candidates: IdealXiCandidate[],
  options: { benchSize?: number; slots?: Record<string, number> } = {},
): TeamHubXiBundle {
  const benchSize = options.benchSize ?? 7;
  const slots = { ...DEFAULT_SLOTS, ...(options.slots ?? {}) };
  const sorted = [...candidates].sort(
    (a, b) => scoreIdealXiCandidate(b) - scoreIdealXiCandidate(a),
  );

  const picked = new Set<number>();
  const starters: TeamHubXiSlot[] = [];

  for (const [pos, need] of Object.entries(slots)) {
    const pool = sorted.filter(
      (c) => normalizePosition(c.position) === pos && !picked.has(c.playerId),
    );
    for (const c of pool.slice(0, need)) {
      picked.add(c.playerId);
      starters.push(toSlot(c, true));
    }
  }

  const stillNeed = 11 - starters.length;
  if (stillNeed > 0) {
    for (const c of sorted) {
      if (starters.length >= 11) break;
      if (picked.has(c.playerId)) continue;
      picked.add(c.playerId);
      starters.push(toSlot(c, true));
    }
  }

  const bench: TeamHubXiSlot[] = [];
  for (const c of sorted) {
    if (bench.length >= benchSize) break;
    if (picked.has(c.playerId)) continue;
    picked.add(c.playerId);
    bench.push(toSlot(c, false));
  }

  const order = ["GOALKEEPER", "DEFENDER", "MIDFIELDER", "FORWARD", "UNKNOWN"];
  starters.sort(
    (a, b) => order.indexOf(a.position) - order.indexOf(b.position),
  );
  bench.sort((a, b) => order.indexOf(a.position) - order.indexOf(b.position));

  return {
    source: "season",
    formation: "1-4-3-3*",
    matchId: null,
    kickoffAt: null,
    starters: starters.slice(0, 11),
    bench,
  };
}

export function buildXiFromLineupPlayers(
  players: Array<{
    playerId: number;
    name: string;
    photoUrl: string | null;
    position: string | null;
    detailedPosition: string | null;
    shirtNumber: number | null;
    starter: boolean;
    captain: boolean;
    averageRating: number | null;
    starts: number;
    minutes: number;
    goals: number;
    assists: number;
    injured: boolean;
  }>,
  meta: {
    formation: string | null;
    matchId: number;
    kickoffAt: string;
  },
): TeamHubXiBundle | null {
  const starters = players
    .filter((p) => p.starter)
    .map((p) => ({
      playerId: p.playerId,
      name: p.name,
      photoUrl: p.photoUrl,
      position: normalizePosition(p.position),
      detailedPosition: p.detailedPosition,
      shirtNumber: p.shirtNumber,
      starter: true,
      captain: p.captain,
      averageRating: p.averageRating,
      starts: p.starts,
      minutes: p.minutes,
      goals: p.goals,
      assists: p.assists,
      injured: p.injured,
    }));

  if (starters.length < 8) return null;

  const bench = players
    .filter((p) => !p.starter)
    .map((p) => ({
      playerId: p.playerId,
      name: p.name,
      photoUrl: p.photoUrl,
      position: normalizePosition(p.position),
      detailedPosition: p.detailedPosition,
      shirtNumber: p.shirtNumber,
      starter: false,
      captain: p.captain,
      averageRating: p.averageRating,
      starts: p.starts,
      minutes: p.minutes,
      goals: p.goals,
      assists: p.assists,
      injured: p.injured,
    }));

  return {
    source: "lineup",
    formation: meta.formation,
    matchId: meta.matchId,
    kickoffAt: meta.kickoffAt,
    starters,
    bench,
  };
}

/**
 * Honest attacking / defensive signal from real averages.
 * Returns null when the sample is too thin to claim a style.
 */
export function derivePlayStyle(input: {
  gfPerGame: number;
  gaPerGame: number;
  possessionAvg: number | null;
  shotsPerGame: number | null;
  sampleSize: number;
}): TeamHubPlayStyle | null {
  if (input.sampleSize < 5) return null;
  if (!Number.isFinite(input.gfPerGame) || !Number.isFinite(input.gaPerGame)) {
    return null;
  }

  const attack =
    input.gfPerGame * 1.15 +
    (input.shotsPerGame != null ? input.shotsPerGame / 14 : 0.6) +
    (input.possessionAvg != null ? input.possessionAvg / 100 : 0.5);
  const defence =
    Math.max(0, 2.6 - input.gaPerGame) * 1.05 +
    (input.possessionAvg != null && input.possessionAvg < 48 ? 0.35 : 0) +
    (input.shotsPerGame != null && input.shotsPerGame < 11 ? 0.2 : 0);

  let labelEn: TeamHubPlayStyle["labelEn"] = "Balanced";
  if (attack - defence >= 0.55 && input.gfPerGame >= 1.4) {
    labelEn = "Attacking";
  } else if (defence - attack >= 0.35 && input.gaPerGame <= 1.05) {
    labelEn = "Defensive";
  }

  const bits = [
    `GF ${input.gfPerGame.toFixed(2)}`,
    `GA ${input.gaPerGame.toFixed(2)}`,
  ];
  if (input.possessionAvg != null) {
    bits.push(`poss ${Math.round(input.possessionAvg)}%`);
  }
  if (input.shotsPerGame != null) {
    bits.push(`shots ${input.shotsPerGame.toFixed(1)}`);
  }

  return {
    labelEn,
    reasonEn: `${input.sampleSize} matches · ${bits.join(" · ")}`,
    gfPerGame: round2(input.gfPerGame),
    gaPerGame: round2(input.gaPerGame),
    possessionAvg:
      input.possessionAvg == null ? null : round2(input.possessionAvg),
    shotsPerGame:
      input.shotsPerGame == null ? null : round2(input.shotsPerGame),
    sampleSize: input.sampleSize,
  };
}

export function deriveTeamSkill(
  ratings: number[],
  sourceEn: TeamHubSkill["sourceEn"],
): TeamHubSkill | null {
  const usable = ratings.filter(
    (r) => Number.isFinite(r) && r > 0 && r <= 10,
  );
  if (usable.length < 5) return null;
  const rating =
    usable.reduce((sum, r) => sum + r, 0) / usable.length;
  return {
    rating: Math.round(rating * 100) / 100,
    sampleSize: usable.length,
    sourceEn,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
