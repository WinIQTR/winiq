/**
 * Pure Ideal / probable XI helpers for the dual-team compare page.
 * Neon ratings + form series only — never invent Sofascore scores.
 */

import { FORM_TREND_MIN_MATCHES } from "@/lib/player-hub-shared";
import {
  isSquadStarPlayer,
  scoreIdealXiCandidate,
  type IdealXiCandidate,
  type TeamHubXiBundle,
  type TeamHubXiSlot,
} from "@/lib/team-hub-shared";

export type CompareFormTrend = "up" | "down" | "steady" | null;

export type CompareIdealXiPlayer = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  position: string;
  /** API-Football grid ("row:col") when known — used for pitch placement. */
  formationSlot: string | null;
  shirtNumber: number | null;
  captain: boolean;
  /** True when this on-pitch player is injured/unavailable (no healthy replacement). */
  injured: boolean;
  /** Season / XI average rating from Neon — null when missing. */
  averageRating: number | null;
  /** Rising / falling / steady from recent rated matches; null when series too short. */
  formTrend: CompareFormTrend;
  /** Rated match rows used for the trend (honest empty when 0). */
  formSampleSize: number;
  star: boolean;
  /** True when this player replaced an injured/unavailable XI pick. */
  isReplacement: boolean;
  /** Name of the injured player this slot replaced (honest label). */
  replacedInjuredName: string | null;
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

export type HorizontalPitchColumn = {
  /** 0 = GK / defense side; increases toward attack. */
  index: number;
  lineSize: number;
  players: CompareIdealXiPlayer[];
};

/** Formation / grid line role on the horizontal pitch (defense → attack). */
export type PitchLineKind =
  | "gk"
  | "def"
  | "mid-def"
  | "mid"
  | "mid-att"
  | "att";

/**
 * English pitch-role codes used as i18n keys (TR abbrevs via dictionary:
 * GK→KL, CB→STP, CAM→OOS, …).
 */
export type PitchRoleAbbrev =
  | "GK"
  | "LB"
  | "CB"
  | "RB"
  | "CDM"
  | "CM"
  | "CAM"
  | "LW"
  | "RW"
  | "ST"
  | "SS"
  | "DF"
  | "MF"
  | "FW";

export type PitchRoleLabel = {
  /** Short code for the badge (`t("GK")` → KL). */
  abbrev: PitchRoleAbbrev;
  /** Full English name for tooltip (`t("Goalkeeper")`). */
  fullEn: string;
};

const PITCH_ROLE_FULL_EN: Record<PitchRoleAbbrev, string> = {
  GK: "Goalkeeper",
  LB: "Left-Back",
  CB: "Centre-Back",
  RB: "Right-Back",
  CDM: "Defensive Midfield",
  CM: "Central Midfield",
  CAM: "Attacking Midfield",
  LW: "Left Winger",
  RW: "Right Winger",
  ST: "Centre-Forward",
  SS: "Second Striker",
  DF: "Defender",
  MF: "Midfielder",
  FW: "Forward",
};

/** Classify horizontal columns into GK / def / mid* / attack by column count. */
export function classifyPitchLineKinds(columnCount: number): PitchLineKind[] {
  if (columnCount <= 0) return [];
  if (columnCount === 1) return ["gk"];
  if (columnCount === 2) return ["gk", "att"];
  if (columnCount === 3) return ["gk", "def", "att"];
  if (columnCount === 4) return ["gk", "def", "mid", "att"];
  if (columnCount === 5) return ["gk", "def", "mid-def", "mid-att", "att"];

  const kinds: PitchLineKind[] = ["gk", "def"];
  const midCount = columnCount - 3;
  for (let i = 0; i < midCount; i++) {
    if (i === 0) kinds.push("mid-def");
    else if (i === midCount - 1) kinds.push("mid-att");
    else kinds.push("mid");
  }
  kinds.push("att");
  return kinds;
}

function coarsePitchAbbrev(position: string): PitchRoleAbbrev {
  switch (position) {
    case "GOALKEEPER":
      return "GK";
    case "DEFENDER":
      return "DF";
    case "MIDFIELDER":
      return "MF";
    case "FORWARD":
      return "FW";
    default:
      return "MF";
  }
}

/**
 * Map a slot inside a formation/grid line to a pitch role abbrev.
 * slotIndex 0 = top of the vertical column = left flank when attack is right.
 */
export function pitchRoleInLine(
  kind: PitchLineKind,
  slotIndex: number,
  lineSize: number,
): PitchRoleAbbrev {
  const size = Math.max(1, lineSize);
  const idx = Math.min(Math.max(0, slotIndex), size - 1);
  const left = idx === 0;
  const right = idx === size - 1;

  switch (kind) {
    case "gk":
      return "GK";
    case "def":
      if (size >= 3 && left) return "LB";
      if (size >= 3 && right) return "RB";
      return "CB";
    case "mid-def":
      return "CDM";
    case "mid-att":
      if (size >= 3 && left) return "LW";
      if (size >= 3 && right) return "RW";
      return "CAM";
    case "mid":
      // Wide mid lines (e.g. 3-5-2): flanks as wing-backs, interior CDM/CM.
      if (size >= 5 && left) return "LB";
      if (size >= 5 && right) return "RB";
      if (size >= 5) {
        if (idx === 1 || idx === size - 2) return "CDM";
        return "CM";
      }
      return "CM";
    case "att":
      if (size >= 3 && left) return "LW";
      if (size >= 3 && right) return "RW";
      if (size === 2) return idx === 0 ? "SS" : "ST";
      return "ST";
    default:
      return "MF";
  }
}

export function pitchRoleLabel(abbrev: PitchRoleAbbrev): PitchRoleLabel {
  return { abbrev, fullEn: PITCH_ROLE_FULL_EN[abbrev] };
}

/**
 * Attach formation/grid-derived pitch roles to each player in horizontal columns.
 * Falls back to coarse GOALKEEPER/DEFENDER/… when a column is empty/unknown.
 */
export function assignPitchRoles(
  columns: HorizontalPitchColumn[],
): Array<
  HorizontalPitchColumn & {
    lineKind: PitchLineKind;
    roles: PitchRoleLabel[];
  }
> {
  const kinds = classifyPitchLineKinds(columns.length);
  return columns.map((col, i) => {
    const kind = kinds[i] ?? (i === 0 ? "gk" : "mid");
    const roles = col.players.map((player, slotIndex) => {
      // Prefer formation/grid slot; coarse enum only if the line has no shape.
      const abbrev =
        col.players.length > 0
          ? pitchRoleInLine(kind, slotIndex, col.players.length)
          : coarsePitchAbbrev(player.position);
      return pitchRoleLabel(abbrev);
    });
    return { ...col, lineKind: kind, roles };
  });
}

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
  extras: {
    isReplacement?: boolean;
    replacedInjuredName?: string | null;
  } = {},
): CompareIdealXiPlayer {
  const { trend, sampleSize } = formTrendFromRatings(ratingsNewestFirst);
  return {
    playerId: slot.playerId,
    name: slot.name,
    photoUrl: slot.photoUrl,
    position: slot.position,
    formationSlot: slot.detailedPosition,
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
    isReplacement: extras.isReplacement === true,
    replacedInjuredName: extras.replacedInjuredName ?? null,
  };
}

function slotToCandidate(slot: TeamHubXiSlot): IdealXiCandidate {
  return {
    playerId: slot.playerId,
    name: slot.name,
    photoUrl: slot.photoUrl,
    position: slot.position,
    detailedPosition: slot.detailedPosition,
    shirtNumber: slot.shirtNumber,
    starts: slot.starts,
    minutes: slot.minutes,
    averageRating: slot.averageRating,
    goals: slot.goals,
    assists: slot.assists,
    injured: slot.injured,
  };
}

/**
 * If an XI starter is injured/unavailable, put the best healthy same-position
 * bench alternative on the pitch (Neon rating / starts / minutes / G+A).
 * Prefer replacement ON pitch; keep injured on pitch with sakat only when no alt.
 */
export function applyInjuryReplacements(
  starters: TeamHubXiSlot[],
  bench: TeamHubXiSlot[],
): Array<{
  slot: TeamHubXiSlot;
  isReplacement: boolean;
  replacedInjuredName: string | null;
}> {
  const used = new Set(starters.map((s) => s.playerId));
  const pool = [...bench];

  return starters.map((starter) => {
    if (!starter.injured) {
      return {
        slot: starter,
        isReplacement: false,
        replacedInjuredName: null,
      };
    }

    const candidates = pool
      .filter(
        (c) =>
          !c.injured &&
          !used.has(c.playerId) &&
          c.position === starter.position,
      )
      .sort(
        (a, b) =>
          scoreIdealXiCandidate(slotToCandidate(b)) -
          scoreIdealXiCandidate(slotToCandidate(a)),
      );

    const alt = candidates[0];
    if (!alt) {
      return {
        slot: starter,
        isReplacement: false,
        replacedInjuredName: null,
      };
    }

    used.add(alt.playerId);
    const idx = pool.findIndex((p) => p.playerId === alt.playerId);
    if (idx >= 0) pool.splice(idx, 1);

    return {
      slot: alt,
      isReplacement: true,
      replacedInjuredName: starter.name,
    };
  });
}

/**
 * Parse formation into line sizes including GK as column 0.
 * Accepts "4-2-3-1", "4-3-3", "1-4-3-3*" (season Ideal XI).
 */
export function parseFormationLineSizes(
  formation: string | null | undefined,
): number[] {
  const fallback = [1, 4, 3, 3];
  if (!formation) return fallback;

  const parts = formation
    .replace(/\*/g, "")
    .trim()
    .split(/[-–—]/)
    .map((p) => Number.parseInt(p.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (!parts.length) return fallback;

  const sum = parts.reduce((a, b) => a + b, 0);
  if (sum === 11) return parts;
  if (sum === 10) return [1, ...parts];
  if (parts[0] === 1 && sum > 11) return parts.slice(0, 5);
  return fallback;
}

function parseGridSlot(
  slot: string | null | undefined,
): { row: number; col: number } | null {
  if (!slot) return null;
  const m = /^(\d+)\s*:\s*(\d+)$/.exec(slot.trim());
  if (!m) return null;
  const row = Number.parseInt(m[1]!, 10);
  const col = Number.parseInt(m[2]!, 10);
  if (!Number.isFinite(row) || !Number.isFinite(col) || row < 1 || col < 1) {
    return null;
  }
  return { row, col };
}

function sortByRatingDesc(players: CompareIdealXiPlayer[]): CompareIdealXiPlayer[] {
  return [...players].sort((a, b) => {
    const ra = a.averageRating ?? -1;
    const rb = b.averageRating ?? -1;
    if (rb !== ra) return rb - ra;
    return a.playerId - b.playerId;
  });
}

function takePlayers(
  pool: CompareIdealXiPlayer[],
  count: number,
): CompareIdealXiPlayer[] {
  return pool.splice(0, Math.max(0, count));
}

/**
 * Horizontal pitch columns: defense → attack (left → right).
 * Uses API-Football grid when ≥8 starters have it; else formation string.
 */
export function groupXiByHorizontalColumns(
  starters: CompareIdealXiPlayer[],
  formation: string | null,
): HorizontalPitchColumn[] {
  if (!starters.length) return [];

  const withGrid = starters
    .map((p) => ({ player: p, grid: parseGridSlot(p.formationSlot) }))
    .filter((x): x is { player: CompareIdealXiPlayer; grid: { row: number; col: number } } =>
      x.grid != null,
    );

  if (withGrid.length >= 8) {
    const byRow = new Map<number, Array<{ player: CompareIdealXiPlayer; col: number }>>();
    for (const item of withGrid) {
      const list = byRow.get(item.grid.row) ?? [];
      list.push({ player: item.player, col: item.grid.col });
      byRow.set(item.grid.row, list);
    }
    // Place any starters missing grid into the densest outfield row by position.
    const placed = new Set(withGrid.map((g) => g.player.playerId));
    for (const player of starters) {
      if (placed.has(player.playerId)) continue;
      const preferRow =
        player.position === "GOALKEEPER"
          ? 1
          : player.position === "DEFENDER"
            ? 2
            : player.position === "FORWARD"
              ? Math.max(...byRow.keys(), 2)
              : 3;
      const list = byRow.get(preferRow) ?? [];
      list.push({ player, col: list.length + 1 });
      byRow.set(preferRow, list);
    }

    const rows = [...byRow.keys()].sort((a, b) => a - b);
    return rows.map((row, index) => {
      const players = (byRow.get(row) ?? [])
        .sort((a, b) => a.col - b.col)
        .map((x) => x.player);
      return { index, lineSize: players.length, players };
    });
  }

  const lineSizes = parseFormationLineSizes(formation);
  const gk = sortByRatingDesc(
    starters.filter((p) => p.position === "GOALKEEPER"),
  );
  const def = sortByRatingDesc(
    starters.filter((p) => p.position === "DEFENDER"),
  );
  const mid = sortByRatingDesc(
    starters.filter((p) => p.position === "MIDFIELDER"),
  );
  const fwd = sortByRatingDesc(
    starters.filter((p) => p.position === "FORWARD"),
  );
  const unknown = sortByRatingDesc(
    starters.filter(
      (p) =>
        p.position !== "GOALKEEPER" &&
        p.position !== "DEFENDER" &&
        p.position !== "MIDFIELDER" &&
        p.position !== "FORWARD",
    ),
  );

  const outfield = lineSizes.slice(1);
  const columns: HorizontalPitchColumn[] = [];

  // Column 0 — GK
  const gkNeed = lineSizes[0] ?? 1;
  const gkPlayers = takePlayers(gk, gkNeed);
  while (gkPlayers.length < gkNeed && unknown.length) {
    gkPlayers.push(unknown.shift()!);
  }
  columns.push({ index: 0, lineSize: gkNeed, players: gkPlayers });

  if (outfield.length === 0) {
    const rest = [...def, ...mid, ...fwd, ...unknown];
    if (rest.length) {
      columns.push({ index: 1, lineSize: rest.length, players: rest });
    }
    return columns;
  }

  // First outfield line = defenders; last = forwards; middle = midfielders.
  // Multi-line midfields (e.g. 4-2-3-1) split the mid pool left→right.
  const midLineIndexes: number[] = [];
  for (let i = 0; i < outfield.length; i++) {
    if (i === 0) continue;
    if (i === outfield.length - 1) continue;
    midLineIndexes.push(i);
  }
  // 2-line formations (4-3-3 style outfield): middle line(s) only when >2 lines
  if (outfield.length === 2) {
    // [DEF, FWD] rare — treat first as def, second as fwd; mids fill gaps
  } else if (outfield.length === 3) {
    midLineIndexes.length = 0;
    midLineIndexes.push(1);
  }

  const midNeeds = midLineIndexes.map((i) => outfield[i] ?? 0);
  const midBuckets: CompareIdealXiPlayer[][] = midLineIndexes.map(() => []);
  const midPool = [...mid];
  for (let bi = 0; bi < midBuckets.length; bi++) {
    midBuckets[bi] = takePlayers(midPool, midNeeds[bi] ?? 0);
  }
  if (midPool.length && midBuckets.length) {
    midBuckets[midBuckets.length - 1]!.push(...midPool.splice(0));
  }

  let midBucketCursor = 0;
  for (let i = 0; i < outfield.length; i++) {
    const need = outfield[i] ?? 0;
    let players: CompareIdealXiPlayer[] = [];

    if (i === 0) {
      players = takePlayers(def, need);
      while (players.length < need && unknown.length) {
        players.push(unknown.shift()!);
      }
      while (players.length < need && midPool.length) {
        players.push(midPool.shift()!);
      }
    } else if (i === outfield.length - 1 && outfield.length > 1) {
      players = takePlayers(fwd, need);
      while (players.length < need && midPool.length) {
        players.push(midPool.shift()!);
      }
      while (players.length < need && unknown.length) {
        players.push(unknown.shift()!);
      }
      while (players.length < need && def.length) {
        players.push(def.shift()!);
      }
    } else {
      const bucket = midBuckets[midBucketCursor] ?? [];
      midBucketCursor += 1;
      players = bucket.slice(0, need);
      while (players.length < need && unknown.length) {
        players.push(unknown.shift()!);
      }
      while (players.length < need && fwd.length) {
        players.push(fwd.shift()!);
      }
      while (players.length < need && def.length) {
        players.push(def.shift()!);
      }
    }

    columns.push({ index: i + 1, lineSize: need, players });
  }

  const leftover = [...gk, ...def, ...midPool, ...fwd, ...unknown];
  if (leftover.length) {
    const last = columns[columns.length - 1];
    if (last && last.index > 0) {
      last.players.push(...leftover);
    } else {
      columns.push({
        index: columns.length,
        lineSize: leftover.length,
        players: leftover,
      });
    }
  }

  return columns;
}

/** @deprecated Prefer groupXiByHorizontalColumns for the compare pitch. */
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

  const resolved = applyInjuryReplacements(xi.starters, xi.bench ?? []);

  return {
    teamId: options.teamId,
    teamName: options.teamName,
    logoUrl: options.logoUrl,
    source: xi.source,
    formation: xi.formation,
    matchId: xi.matchId,
    starters: resolved.map(({ slot, isReplacement, replacedInjuredName }) =>
      enrichXiPlayer(slot, ratingsByPlayerId.get(slot.playerId) ?? [], {
        isReplacement,
        replacedInjuredName,
      }),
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
