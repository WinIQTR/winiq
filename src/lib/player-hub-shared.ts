/**
 * Pure helpers for player hub (no DB / Prisma).
 */

export type PlayerHubRadarAxis = {
  key: string;
  labelEn: string;
  /** 0–100 normalized from real season rates; omitted axes stay off the chart. */
  value: number;
};

type SeasonRadarInput = {
  minutes: number;
  shots: number;
  shotsOnTarget: number;
  passAccuracy: number | null;
  keyPasses: number;
  successfulDribbles: number;
  dribbleAttempts: number;
  duels: number;
  duelsWon: number;
  tackles: number;
  yellowCards: number;
  redCards: number;
  goals: number;
  assists: number;
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function pct(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return clamp01(part / whole) * 100;
}

/**
 * Build a stats radar from real season rates only — no FIFA skill labels.
 * Axes with insufficient samples are dropped.
 */
export function buildSeasonStatsRadar(
  season: SeasonRadarInput | null,
): PlayerHubRadarAxis[] {
  if (!season || season.minutes < 90) return [];

  const axes: PlayerHubRadarAxis[] = [];
  const sot = pct(season.shotsOnTarget, season.shots);
  if (sot != null && season.shots >= 5) {
    axes.push({ key: "sot", labelEn: "Shots on target %", value: Math.round(sot) });
  }

  if (season.passAccuracy != null && season.minutes >= 180) {
    axes.push({
      key: "pass",
      labelEn: "Pass accuracy %",
      value: Math.round(clamp01(season.passAccuracy / 100) * 100),
    });
  }

  const duel = pct(season.duelsWon, season.duels);
  if (duel != null && season.duels >= 10) {
    axes.push({ key: "duels", labelEn: "Duels won %", value: Math.round(duel) });
  }

  const dribble = pct(season.successfulDribbles, season.dribbleAttempts);
  if (dribble != null && season.dribbleAttempts >= 5) {
    axes.push({ key: "dribbles", labelEn: "Dribbles won %", value: Math.round(dribble) });
  }

  if (season.minutes >= 180) {
    const tacklesPer90 = (season.tackles * 90) / season.minutes;
    axes.push({
      key: "tackles",
      labelEn: "Tackles / 90",
      value: Math.round(clamp01(tacklesPer90 / 4) * 100),
    });
  }

  if (season.minutes >= 180) {
    const gaPer90 = ((season.goals + season.assists) * 90) / season.minutes;
    axes.push({
      key: "ga",
      labelEn: "G+A / 90",
      value: Math.round(clamp01(gaPer90 / 1) * 100),
    });
  }

  if (season.minutes >= 180) {
    const cardsPer90 = ((season.yellowCards + season.redCards * 2) * 90) / season.minutes;
    axes.push({
      key: "discipline",
      labelEn: "Discipline",
      value: Math.round(clamp01(1 - cardsPer90 / 1.2) * 100),
    });
  }

  if (season.minutes >= 180 && season.keyPasses > 0) {
    const kp = (season.keyPasses * 90) / season.minutes;
    axes.push({
      key: "keyPasses",
      labelEn: "Key passes / 90",
      value: Math.round(clamp01(kp / 3) * 100),
    });
  }

  return axes.length >= 3 ? axes : [];
}

/**
 * Rated match rows required before the form sparkline is shown.
 * Chart any available PlayerMatchPerformance ratings (≥1); trend still needs more.
 */
export const FORM_CHART_MIN_MATCHES = 1;

/** Rated matches required before rising/falling/steady form labels. */
export const FORM_TREND_MIN_MATCHES = 6;

export function shortPlayerName(input: {
  name: string;
  firstName: string | null;
  lastName: string | null;
}): string {
  const first = input.firstName?.trim();
  const last = input.lastName?.trim();
  if (first && last) {
    return `${first.charAt(0).toLocaleUpperCase("tr-TR")}. ${last}`;
  }
  return input.name;
}

export type LastFiveRecord = {
  wins: number;
  draws: number;
  losses: number;
  played: number;
};

export type FormSeriesPoint = {
  matchId: number;
  rating: number;
  kickoffAt: string;
};

/**
 * Chronological rating series from newest-first player match rows.
 * Same source as recent-matches table / Son 5 W-D-L.
 */
export function buildFormSeriesFromMatches(
  matches: Array<{
    matchId: number;
    rating: number | null;
    kickoffAt: string;
  }>,
): FormSeriesPoint[] {
  return matches
    .filter(
      (match): match is { matchId: number; rating: number; kickoffAt: string } =>
        match.rating != null && Number.isFinite(match.rating),
    )
    .map((match) => ({
      matchId: match.matchId,
      rating: match.rating,
      kickoffAt: match.kickoffAt,
    }))
    .reverse();
}

/** Team result of the player's last five scored appearances (G/B/M). */
export function lastFiveRecord(
  matches: Array<{
    homeAway: "HOME" | "AWAY";
    homeScore: number | null;
    awayScore: number | null;
  }>,
): LastFiveRecord {
  const scored = matches
    .filter((match) => match.homeScore != null && match.awayScore != null)
    .slice(0, 5);
  let wins = 0;
  let draws = 0;
  let losses = 0;
  for (const match of scored) {
    const goalsFor = match.homeAway === "HOME" ? match.homeScore! : match.awayScore!;
    const goalsAgainst = match.homeAway === "HOME" ? match.awayScore! : match.homeScore!;
    if (goalsFor > goalsAgainst) wins += 1;
    else if (goalsFor < goalsAgainst) losses += 1;
    else draws += 1;
  }
  return { wins, draws, losses, played: scored.length };
}

/**
 * Honest Son 5 copy: never invent 0G 0B 0M when there are no scored player rows.
 */
export function lastFiveSummaryKind(
  record: LastFiveRecord,
  options: { seasonAppearances: number; matchRowCount: number },
): "record" | "missing_match_rows" | "no_scored_results" {
  if (record.played > 0) return "record";
  if (options.matchRowCount > 0) return "no_scored_results";
  if (options.seasonAppearances > 0) return "missing_match_rows";
  return "no_scored_results";
}

export function playerHubPath(playerId: number): string {
  return `/member/players/${playerId}`;
}
