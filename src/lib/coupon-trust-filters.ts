/**
 * Shared trust / quality gates for 2-leg (and short) coupons.
 * Implements approved uplift levers A–H without random selection.
 */

export const COUPON_MIN_LEG_ODDS = 1.24;

export const COUPON_HIST_MIN_SAMPLES = 8;
export const COUPON_HIST_MIN_HIT_RATE = 45;
export const COUPON_HIST_SOFT_SAMPLES = 5;

export type MarketFamily =
  | "MATCH_RESULT"
  | "DOUBLE_CHANCE"
  | "BTTS"
  | "TOTAL_GOALS"
  | "TEAM_GOALS"
  | "HANDICAP"
  | "CORRECT_SCORE"
  | "OTHER";

export function marketFamilyOf(
  marketKey: string,
  market = "",
  selection = "",
): MarketFamily {
  const blob = `${marketKey} ${market} ${selection}`.toLowerCase();
  if (
    /match_result|1x2|ms\b|maç sonucu|match result/.test(blob) ||
    /^(home|away|draw)$/i.test(selection.trim())
  ) {
    return "MATCH_RESULT";
  }
  if (/double_chance|çift|cifte|1x|x2|12/.test(blob)) return "DOUBLE_CHANCE";
  if (/btts|karşılıklı|karsilikli|both.?teams/.test(blob)) return "BTTS";
  if (/total_goals|over|under|üst|alt|tg-|gol/.test(blob) && !/home_|away_|team/.test(blob)) {
    return "TOTAL_GOALS";
  }
  if (/home_.*goals|away_.*goals|team.?goals|ev gol|dep gol/.test(blob)) {
    return "TEAM_GOALS";
  }
  if (/handicap|hcp|asian/.test(blob)) return "HANDICAP";
  if (/score-|correct.?score|skor/.test(blob)) return "CORRECT_SCORE";
  return "OTHER";
}

export function passesMinLegOdds(odds: number | null | undefined): boolean {
  return typeof odds === "number" && Number.isFinite(odds) && odds >= COUPON_MIN_LEG_ODDS;
}

export function passesHistoricalGate(input: {
  hitRate: number | null | undefined;
  samples: number;
  strict: boolean;
}): boolean {
  const samples = Math.max(0, input.samples || 0);
  if (samples < COUPON_HIST_SOFT_SAMPLES) {
    // Not enough history — allow, but strict bands prefer known history via scoring.
    return !input.strict || samples === 0;
  }
  if (input.hitRate == null || !Number.isFinite(input.hitRate)) {
    return !input.strict;
  }
  if (samples >= COUPON_HIST_MIN_SAMPLES) {
    return input.hitRate >= COUPON_HIST_MIN_HIT_RATE;
  }
  // Soft sample band: keep only if not terrible.
  return input.hitRate >= COUPON_HIST_MIN_HIT_RATE - 5;
}

export function historicalTrustBoost(input: {
  hitRate: number | null | undefined;
  samples: number;
}): number {
  const samples = Math.max(0, input.samples || 0);
  if (samples < COUPON_HIST_SOFT_SAMPLES || input.hitRate == null) return 0;
  const weight = Math.min(1, samples / COUPON_HIST_MIN_SAMPLES);
  return (input.hitRate - 50) * 0.2 * weight;
}

/** C — squad / injury soft gate from prediction warnings + fitness. */
export function passesSquadGate(input: {
  warnings?: readonly string[] | null;
  homeFitness?: number | null;
  awayFitness?: number | null;
}): boolean {
  const warnings = (input.warnings ?? []).join(" ").toLocaleLowerCase("tr-TR");
  if (/kritik sakat|critical injury|kadroda kritik|missing key|yokluğu kritik/.test(warnings)) {
    return false;
  }
  if (
    typeof input.homeFitness === "number" &&
    input.homeFitness < 35 &&
    typeof input.awayFitness === "number" &&
    input.awayFitness < 35
  ) {
    return false;
  }
  return true;
}

/**
 * E — xG / expected goals sanity for totals-style picks.
 * Returns false when the pick fights the projected goal environment.
 */
export function passesExpectedGoalsGate(input: {
  marketKey: string;
  selection: string;
  expectedHomeGoals?: number | null;
  expectedAwayGoals?: number | null;
}): boolean {
  const home = input.expectedHomeGoals;
  const away = input.expectedAwayGoals;
  if (
    home == null ||
    away == null ||
    !Number.isFinite(home) ||
    !Number.isFinite(away)
  ) {
    return true;
  }
  const total = home + away;
  const key = `${input.marketKey} ${input.selection}`.toLowerCase();
  const over = /over|üst|ust/.test(key);
  const under = /under|alt/.test(key);
  const lineMatch = key.match(/(\d+(?:\.\d+)?)/);
  const line = lineMatch ? Number(lineMatch[1]) : 2.5;
  if (!Number.isFinite(line)) return true;
  if (over && total < line - 0.35) return false;
  if (under && total > line + 0.35) return false;
  return true;
}

/** F — referee-sensitive markets need cleaner signals; soft reject noisy keys without support. */
export function isRefereeSensitiveMarket(marketKey: string, market = ""): boolean {
  const blob = `${marketKey} ${market}`.toLowerCase();
  return /card|kart|foul|faul|corner|korner/.test(blob);
}

/** D — correlation: same family twice (e.g. two OVERs) is rejected for short coupons. */
export function passesCorrelationGate(
  legs: ReadonlyArray<{ marketKey: string; market?: string; selection?: string; leagueApiId?: number; leagueName?: string }>,
): boolean {
  if (legs.length < 2) return true;
  const families = legs.map((leg) =>
    marketFamilyOf(leg.marketKey, leg.market ?? "", leg.selection ?? ""),
  );
  const familyCounts = new Map<MarketFamily, number>();
  for (const family of families) {
    familyCounts.set(family, (familyCounts.get(family) ?? 0) + 1);
  }
  for (const [family, count] of familyCounts) {
    if (family !== "OTHER" && count > 1) return false;
  }
  // Prefer different leagues on 2-leg when league ids exist.
  if (legs.length === 2) {
    const a = legs[0]?.leagueApiId;
    const b = legs[1]?.leagueApiId;
    if (typeof a === "number" && typeof b === "number" && a === b) {
      // Same league allowed only if families already differ (checked above).
      return families[0] !== families[1];
    }
    const nameA = legs[0]?.leagueName?.trim().toLocaleLowerCase("tr-TR");
    const nameB = legs[1]?.leagueName?.trim().toLocaleLowerCase("tr-TR");
    if (nameA && nameB && nameA === nameB && families[0] === families[1]) {
      return false;
    }
  }
  return true;
}

/** G — reject negative (or non-positive) market edge on trusted bands. */
export function passesMarketEdgeGate(
  edge: number | null | undefined,
  strict: boolean,
): boolean {
  if (!strict) return true;
  if (edge == null || !Number.isFinite(edge)) return false;
  return edge >= 0;
}

export function roundTrust(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
