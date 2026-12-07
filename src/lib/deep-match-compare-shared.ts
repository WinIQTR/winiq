/**
 * Pure deep squad / Ideal XI compare for league matches.
 * Neon stats only — never invents physical speed/distance.
 */

import {
  pickIdealXiFromSeason,
  type IdealXiCandidate,
  type TeamHubXiBundle,
  type TeamHubXiSlot,
} from "@/lib/team-hub-shared";

export type DeepComparePlayerInput = IdealXiCandidate & {
  appearances: number;
  shots: number;
  shotsOnTarget: number;
  passes: number;
  passAccuracy: number | null;
  keyPasses: number;
  successfulDribbles: number;
  dribbleAttempts: number;
  duels: number;
  duelsWon: number;
  tackles: number;
  interceptions: number;
  yellowCards: number;
  redCards: number;
  /** Height/weight only — API-Football has no speed/distance in Neon. */
  heightCm: number | null;
  weightKg: number | null;
};

export type DeepCompareSideInput = {
  teamId: number;
  teamName: string;
  logoUrl: string | null;
  players: DeepComparePlayerInput[];
  /** Optional pre-built XI (lineup); else season Ideal XI. */
  xi?: TeamHubXiBundle | null;
  avgPossession: number | null;
  avgShots: number | null;
  avgXg: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  played: number | null;
  cleanSheet: number | null;
  failedToScore: number | null;
  squadRating: number | null;
};

export type DeepPlayerMatchup = {
  position: string;
  home: {
    playerId: number;
    name: string;
    photoUrl: string | null;
    rating: number | null;
    skill: number;
    physical: number | null;
  } | null;
  away: {
    playerId: number;
    name: string;
    photoUrl: string | null;
    rating: number | null;
    skill: number;
    physical: number | null;
  } | null;
  edge: "HOME" | "AWAY" | "EVEN";
  delta: number;
};

export type DeepCompareTeamSide = {
  teamId: number;
  teamName: string;
  logoUrl: string | null;
  xi: TeamHubXiBundle;
  squadRating: number | null;
  teamScore: number;
  samplePlayers: number;
};

export type DeepMatchCompare = {
  active: boolean;
  reasonInactiveEn: string | null;
  home: DeepCompareTeamSide | null;
  away: DeepCompareTeamSide | null;
  matchups: DeepPlayerMatchup[];
  edge: "HOME" | "AWAY" | "EVEN";
  scoreHome: number;
  scoreAway: number;
  summaryEn: string;
  reasons: string[];
  /** Distinct list badge. */
  badgeEn: "Deep compare";
};

const MIN_PLAYERS_WITH_APPS = 8;
const MIN_RATED = 6;

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** Stats-skill 0–100 from real season rates (not FIFA). */
export function playerStatsSkill(p: DeepComparePlayerInput): number {
  const rating = p.averageRating ?? 6.2;
  const ratingPts = clamp(((rating - 5.5) / 3) * 55, 0, 55);
  const ga = p.goals + p.assists;
  const gaPts = clamp(ga * 2.2, 0, 18);
  const duelPct =
    p.duels > 0 ? p.duelsWon / p.duels : p.passAccuracy != null ? p.passAccuracy / 100 : 0.5;
  const duelPts = clamp(duelPct * 12, 0, 12);
  const startPts = clamp(p.starts * 0.35, 0, 10);
  const tacklePts = clamp(p.tackles * 0.15 + p.interceptions * 0.12, 0, 5);
  return Math.round(clamp(ratingPts + gaPts + duelPts + startPts + tacklePts, 0, 100));
}

/**
 * Physical score only when height+weight present for both sides of a duel.
 * Speed/distance are NOT in Neon/API schema — never invent.
 */
export function physicalScore(
  heightCm: number | null,
  weightKg: number | null,
): number | null {
  if (heightCm == null || weightKg == null) return null;
  if (heightCm < 140 || heightCm > 220 || weightKg < 45 || weightKg > 120) return null;
  // Normalize around typical CB/CM frame — display aid only.
  const h = clamp((heightCm - 165) / 30, 0, 1);
  const w = clamp((weightKg - 60) / 30, 0, 1);
  return Math.round(clamp((h * 0.55 + w * 0.45) * 100, 0, 100));
}

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function sideCoverage(players: DeepComparePlayerInput[]): {
  ok: boolean;
  withApps: number;
  rated: number;
} {
  const withApps = players.filter((p) => p.appearances > 0).length;
  const rated = players.filter(
    (p) => p.averageRating != null && p.appearances > 0,
  ).length;
  return {
    ok: withApps >= MIN_PLAYERS_WITH_APPS && rated >= MIN_RATED,
    withApps,
    rated,
  };
}

function resolveXi(side: DeepCompareSideInput): TeamHubXiBundle | null {
  if (side.xi && side.xi.starters.length >= 8) return side.xi;
  const candidates: IdealXiCandidate[] = side.players.map((p) => ({
    playerId: p.playerId,
    name: p.name,
    photoUrl: p.photoUrl,
    position: p.position,
    detailedPosition: p.detailedPosition,
    shirtNumber: p.shirtNumber,
    starts: p.starts,
    minutes: p.minutes,
    averageRating: p.averageRating,
    goals: p.goals,
    assists: p.assists,
    injured: p.injured,
  }));
  if (candidates.filter((c) => c.starts > 0 || c.minutes > 0).length < 8) {
    return null;
  }
  return pickIdealXiFromSeason(candidates);
}

function byId(players: DeepComparePlayerInput[]): Map<number, DeepComparePlayerInput> {
  return new Map(players.map((p) => [p.playerId, p]));
}

function slotScore(
  slot: TeamHubXiSlot,
  stats: DeepComparePlayerInput | undefined,
): number {
  const rating = slot.averageRating ?? stats?.averageRating ?? 6.2;
  const skill = stats ? playerStatsSkill(stats) : clamp(((rating - 5.5) / 3) * 100, 0, 100);
  const formPts = clamp(((rating - 5.8) / 2.5) * 40, 0, 40);
  const skillPts = skill * 0.45;
  const startPts = clamp((slot.starts || stats?.starts || 0) * 0.4, 0, 10);
  const physical = stats
    ? physicalScore(stats.heightCm, stats.weightKg)
    : null;
  const physPts = physical != null ? physical * 0.08 : 0;
  return formPts + skillPts + startPts + physPts;
}

function teamAggregateScore(
  side: DeepCompareSideInput,
  xi: TeamHubXiBundle,
): number {
  const map = byId(side.players);
  const xiPts = mean(xi.starters.map((s) => slotScore(s, map.get(s.playerId)))) ?? 50;
  const squad = side.squadRating ?? mean(
    side.players
      .filter((p) => p.averageRating != null && p.appearances > 0)
      .map((p) => p.averageRating as number),
  );
  const squadPts = squad != null ? clamp(((squad - 5.5) / 3) * 20, 0, 20) : 8;
  const gf = side.goalsFor;
  const ga = side.goalsAgainst;
  const played = side.played;
  let attackPts = 8;
  if (gf != null && played != null && played > 0) {
    attackPts = clamp((gf / played) * 6, 0, 14);
  }
  let defPts = 8;
  if (ga != null && played != null && played > 0) {
    defPts = clamp(14 - (ga / played) * 5, 0, 14);
  }
  const possPts =
    side.avgPossession != null ? clamp((side.avgPossession - 40) / 2, 0, 8) : 3;
  const xgPts = side.avgXg != null ? clamp(side.avgXg * 3, 0, 8) : 3;
  return Math.round(clamp(xiPts * 0.55 + squadPts + attackPts + defPts + possPts + xgPts, 0, 100));
}

function matchPlayersByPosition(
  homeXi: TeamHubXiBundle,
  awayXi: TeamHubXiBundle,
  homePlayers: DeepComparePlayerInput[],
  awayPlayers: DeepComparePlayerInput[],
): DeepPlayerMatchup[] {
  const homeMap = byId(homePlayers);
  const awayMap = byId(awayPlayers);
  const positions = ["GOALKEEPER", "DEFENDER", "MIDFIELDER", "FORWARD"] as const;
  const out: DeepPlayerMatchup[] = [];

  for (const position of positions) {
    const homeSlots = homeXi.starters
      .filter((s) => s.position === position)
      .sort(
        (a, b) =>
          (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
          b.starts - a.starts,
      );
    const awaySlots = awayXi.starters
      .filter((s) => s.position === position)
      .sort(
        (a, b) =>
          (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
          b.starts - a.starts,
      );
    const n = Math.max(homeSlots.length, awaySlots.length);
    for (let i = 0; i < n; i += 1) {
      const h = homeSlots[i] ?? null;
      const a = awaySlots[i] ?? null;
      const hs = h ? homeMap.get(h.playerId) : undefined;
      const as = a ? awayMap.get(a.playerId) : undefined;
      const hSkill = hs ? playerStatsSkill(hs) : h ? Math.round(((h.averageRating ?? 6.2) - 5.5) / 3 * 100) : 0;
      const aSkill = as ? playerStatsSkill(as) : a ? Math.round(((a.averageRating ?? 6.2) - 5.5) / 3 * 100) : 0;
      const hPhys = hs ? physicalScore(hs.heightCm, hs.weightKg) : null;
      const aPhys = as ? physicalScore(as.heightCm, as.weightKg) : null;
      let hTotal = h ? slotScore(h, hs) : 0;
      let aTotal = a ? slotScore(a, as) : 0;
      // Physical only when BOTH have height+weight.
      if (hPhys != null && aPhys != null) {
        hTotal += hPhys * 0.05;
        aTotal += aPhys * 0.05;
      }
      const delta = Math.round((hTotal - aTotal) * 10) / 10;
      const edge: DeepPlayerMatchup["edge"] =
        Math.abs(delta) < 1.5 ? "EVEN" : delta > 0 ? "HOME" : "AWAY";
      out.push({
        position,
        home: h
          ? {
              playerId: h.playerId,
              name: h.name,
              photoUrl: h.photoUrl,
              rating: h.averageRating,
              skill: hSkill,
              physical: hPhys != null && aPhys != null ? hPhys : null,
            }
          : null,
        away: a
          ? {
              playerId: a.playerId,
              name: a.name,
              photoUrl: a.photoUrl,
              rating: a.averageRating,
              skill: aSkill,
              physical: hPhys != null && aPhys != null ? aPhys : null,
            }
          : null,
        edge,
        delta,
      });
    }
  }
  return out;
}

function buildReasons(
  home: DeepCompareSideInput,
  away: DeepCompareSideInput,
  scoreHome: number,
  scoreAway: number,
  matchups: DeepPlayerMatchup[],
): string[] {
  const reasons: string[] = [];
  const gap = Math.abs(scoreHome - scoreAway);
  if (gap >= 1) {
    const leader = scoreHome >= scoreAway ? home.teamName : away.teamName;
    reasons.push(
      `Deep XI edge: ${leader} leads squad compare ${Math.max(scoreHome, scoreAway)}–${Math.min(scoreHome, scoreAway)}.`,
    );
  } else {
    reasons.push(
      `Deep XI compare is even (${scoreHome}–${scoreAway}) on form + stats-skill.`,
    );
  }

  const homeWins = matchups.filter((m) => m.edge === "HOME").length;
  const awayWins = matchups.filter((m) => m.edge === "AWAY").length;
  reasons.push(
    `Position matchups: ${home.teamName} ${homeWins} · ${away.teamName} ${awayWins} · even ${matchups.length - homeWins - awayWins}.`,
  );

  if (home.squadRating != null && away.squadRating != null) {
    reasons.push(
      `Squad rating ${home.teamName} ${home.squadRating.toFixed(2)} vs ${away.teamName} ${away.squadRating.toFixed(2)}.`,
    );
  }

  if (home.avgXg != null && away.avgXg != null) {
    reasons.push(
      `Avg xG ${home.teamName} ${home.avgXg.toFixed(2)} vs ${away.teamName} ${away.avgXg.toFixed(2)}.`,
    );
  }

  return reasons.slice(0, 4);
}

/**
 * Build deep compare when BOTH sides have enough Neon season values.
 */
export function buildDeepMatchCompare(
  home: DeepCompareSideInput,
  away: DeepCompareSideInput,
): DeepMatchCompare {
  const homeCov = sideCoverage(home.players);
  const awayCov = sideCoverage(away.players);

  if (!homeCov.ok || !awayCov.ok) {
    return {
      active: false,
      reasonInactiveEn: !homeCov.ok && !awayCov.ok
        ? "Both teams lack enough Neon season player stats for deep compare."
        : !homeCov.ok
          ? `${home.teamName} lacks enough Neon season player stats for deep compare.`
          : `${away.teamName} lacks enough Neon season player stats for deep compare.`,
      home: null,
      away: null,
      matchups: [],
      edge: "EVEN",
      scoreHome: 0,
      scoreAway: 0,
      summaryEn: "Deep compare unavailable",
      reasons: [],
      badgeEn: "Deep compare",
    };
  }

  const homeXi = resolveXi(home);
  const awayXi = resolveXi(away);
  if (!homeXi || !awayXi) {
    return {
      active: false,
      reasonInactiveEn: "Ideal XI could not be built for both sides from Neon.",
      home: null,
      away: null,
      matchups: [],
      edge: "EVEN",
      scoreHome: 0,
      scoreAway: 0,
      summaryEn: "Deep compare unavailable",
      reasons: [],
      badgeEn: "Deep compare",
    };
  }

  const scoreHome = teamAggregateScore(home, homeXi);
  const scoreAway = teamAggregateScore(away, awayXi);
  const matchups = matchPlayersByPosition(
    homeXi,
    awayXi,
    home.players,
    away.players,
  );
  const edge: DeepMatchCompare["edge"] =
    Math.abs(scoreHome - scoreAway) < 2
      ? "EVEN"
      : scoreHome > scoreAway
        ? "HOME"
        : "AWAY";
  const reasons = buildReasons(home, away, scoreHome, scoreAway, matchups);
  const leader =
    edge === "EVEN"
      ? null
      : edge === "HOME"
        ? home.teamName
        : away.teamName;
  const summaryEn =
    edge === "EVEN"
      ? `Deep compare even · ${scoreHome}–${scoreAway}`
      : `Deep compare: ${leader} · ${scoreHome}–${scoreAway}`;

  return {
    active: true,
    reasonInactiveEn: null,
    home: {
      teamId: home.teamId,
      teamName: home.teamName,
      logoUrl: home.logoUrl,
      xi: homeXi,
      squadRating: home.squadRating,
      teamScore: scoreHome,
      samplePlayers: homeCov.withApps,
    },
    away: {
      teamId: away.teamId,
      teamName: away.teamName,
      logoUrl: away.logoUrl,
      xi: awayXi,
      squadRating: away.squadRating,
      teamScore: scoreAway,
      samplePlayers: awayCov.withApps,
    },
    matchups,
    edge,
    scoreHome,
    scoreAway,
    summaryEn,
    reasons,
    badgeEn: "Deep compare",
  };
}

/** Lightweight list badge payload (no full XI). */
export type DeepCompareListBadge = {
  active: true;
  badgeEn: "Deep compare";
  summaryEn: string;
  edge: "HOME" | "AWAY" | "EVEN";
  scoreHome: number;
  scoreAway: number;
  reasons: string[];
};

export function toDeepCompareListBadge(
  compare: DeepMatchCompare,
): DeepCompareListBadge | null {
  if (!compare.active) return null;
  return {
    active: true,
    badgeEn: compare.badgeEn,
    summaryEn: compare.summaryEn,
    edge: compare.edge,
    scoreHome: compare.scoreHome,
    scoreAway: compare.scoreAway,
    reasons: compare.reasons,
  };
}
