/**
 * Game-state resilience (ideas from football-data-analytics — reimplemented).
 * Reconstruct score flow from goal events; no invented scores.
 */

export type GoalEventLike = {
  teamId: number | null;
  elapsed: number;
  extra?: number | null;
  type: string;
  detail?: string | null;
  /** Stable tie-break when elapsed ties. */
  id?: number;
};

export type MatchOutcomePoints = 0 | 1 | 3;

export type MatchGameStateFlags = {
  homeTrailed: boolean;
  awayTrailed: boolean;
  homeLed: boolean;
  awayLed: boolean;
};

export type TeamGameStateTotals = {
  teamId: number;
  matchesTrailed: number;
  pointsAfterTrail: number;
  winsAfterTrail: number;
  drawsAfterTrail: number;
  lossesAfterTrail: number;
  matchesLed: number;
  pointsAfterLead: number;
  winsAfterLead: number;
  drawsAfterLead: number;
  lossesAfterLead: number;
};

/** API-Football Goal rows that actually change the scoreboard. */
export function isCountingGoalEvent(
  type: string,
  detail?: string | null,
): boolean {
  if (!/goal/i.test(type)) return false;
  if (/missed\s*penalty/i.test(detail ?? "")) return false;
  return true;
}

export function isOwnGoalDetail(detail?: string | null): boolean {
  return /own\s*goal/i.test(detail ?? "");
}

/**
 * Attribute a counting goal to the team that gains a goal on the scoreboard.
 * Own goals: event.teamId is the team that conceded → opponent scores.
 */
export function scoringTeamIdForEvent(
  event: GoalEventLike,
  homeTeamId: number,
  awayTeamId: number,
): number | null {
  if (!isCountingGoalEvent(event.type, event.detail)) return null;
  if (event.teamId == null) return null;
  if (isOwnGoalDetail(event.detail)) {
    if (event.teamId === homeTeamId) return awayTeamId;
    if (event.teamId === awayTeamId) return homeTeamId;
    return null;
  }
  if (event.teamId === homeTeamId || event.teamId === awayTeamId) {
    return event.teamId;
  }
  return null;
}

function sortKey(event: GoalEventLike): number {
  return event.elapsed * 1000 + (event.extra ?? 0) * 10 + (event.id ?? 0);
}

/** Running score after each counting goal (chronological). */
export function buildScoreFlow(
  events: readonly GoalEventLike[],
  homeTeamId: number,
  awayTeamId: number,
): Array<{ home: number; away: number }> {
  const goals = [...events]
    .filter((event) => scoringTeamIdForEvent(event, homeTeamId, awayTeamId) != null)
    .sort((a, b) => sortKey(a) - sortKey(b));

  let home = 0;
  let away = 0;
  const flow: Array<{ home: number; away: number }> = [];
  for (const event of goals) {
    const scorer = scoringTeamIdForEvent(event, homeTeamId, awayTeamId);
    if (scorer === homeTeamId) home += 1;
    else if (scorer === awayTeamId) away += 1;
    else continue;
    flow.push({ home, away });
  }
  return flow;
}

export function flagsFromScoreFlow(
  flow: Array<{ home: number; away: number }>,
): MatchGameStateFlags {
  let homeTrailed = false;
  let awayTrailed = false;
  let homeLed = false;
  let awayLed = false;
  for (const row of flow) {
    if (row.home < row.away) homeTrailed = true;
    if (row.away < row.home) awayTrailed = true;
    if (row.home > row.away) homeLed = true;
    if (row.away > row.home) awayLed = true;
  }
  return { homeTrailed, awayTrailed, homeLed, awayLed };
}

export function pointsFromFinalScore(
  homeScore: number,
  awayScore: number,
): { home: MatchOutcomePoints; away: MatchOutcomePoints } {
  if (homeScore > awayScore) return { home: 3, away: 0 };
  if (awayScore > homeScore) return { home: 0, away: 3 };
  return { home: 1, away: 1 };
}

export function emptyTeamGameStateTotals(teamId: number): TeamGameStateTotals {
  return {
    teamId,
    matchesTrailed: 0,
    pointsAfterTrail: 0,
    winsAfterTrail: 0,
    drawsAfterTrail: 0,
    lossesAfterTrail: 0,
    matchesLed: 0,
    pointsAfterLead: 0,
    winsAfterLead: 0,
    drawsAfterLead: 0,
    lossesAfterLead: 0,
  };
}

function recordOutcome(
  totals: TeamGameStateTotals,
  side: "trail" | "lead",
  points: MatchOutcomePoints,
) {
  if (side === "trail") {
    totals.matchesTrailed += 1;
    totals.pointsAfterTrail += points;
    if (points === 3) totals.winsAfterTrail += 1;
    else if (points === 1) totals.drawsAfterTrail += 1;
    else totals.lossesAfterTrail += 1;
  } else {
    totals.matchesLed += 1;
    totals.pointsAfterLead += points;
    if (points === 3) totals.winsAfterLead += 1;
    else if (points === 1) totals.drawsAfterLead += 1;
    else totals.lossesAfterLead += 1;
  }
}

/**
 * Apply one finished match's events + final score onto two team total bags.
 */
export function accumulateMatchGameState(options: {
  events: readonly GoalEventLike[];
  homeTeamId: number;
  awayTeamId: number;
  homeScore: number;
  awayScore: number;
  homeTotals: TeamGameStateTotals;
  awayTotals: TeamGameStateTotals;
}): MatchGameStateFlags {
  const flow = buildScoreFlow(
    options.events,
    options.homeTeamId,
    options.awayTeamId,
  );
  const flags = flagsFromScoreFlow(flow);
  const points = pointsFromFinalScore(options.homeScore, options.awayScore);

  if (flags.homeTrailed) {
    recordOutcome(options.homeTotals, "trail", points.home);
  }
  if (flags.awayTrailed) {
    recordOutcome(options.awayTotals, "trail", points.away);
  }
  if (flags.homeLed) {
    recordOutcome(options.homeTotals, "lead", points.home);
  }
  if (flags.awayLed) {
    recordOutcome(options.awayTotals, "lead", points.away);
  }
  return flags;
}

export function pointsPerMatch(points: number, matches: number): number | null {
  if (matches <= 0) return null;
  return Math.round((points / matches) * 100) / 100;
}

export type Translate = (source: string) => string;

/** Honest tip when sample is large enough; otherwise null. */
export function buildGameStateTip(
  teamName: string,
  totals: TeamGameStateTotals,
  t: Translate,
): string | null {
  const trailPpm = pointsPerMatch(totals.pointsAfterTrail, totals.matchesTrailed);
  const leadPpm = pointsPerMatch(totals.pointsAfterLead, totals.matchesLed);

  if (trailPpm != null && totals.matchesTrailed >= 3 && trailPpm >= 1.2) {
    return t(
      "{team} average {ppm} pts when trailing ({n} matches).",
    )
      .replace("{team}", teamName)
      .replace("{ppm}", trailPpm.toFixed(2))
      .replace("{n}", String(totals.matchesTrailed));
  }

  if (leadPpm != null && totals.matchesLed >= 3 && leadPpm <= 1.5) {
    return t(
      "{team} drop points after leading ({ppm} pts, {n} matches).",
    )
      .replace("{team}", teamName)
      .replace("{ppm}", leadPpm.toFixed(2))
      .replace("{n}", String(totals.matchesLed));
  }

  if (leadPpm != null && totals.matchesLed >= 3 && leadPpm >= 2.5) {
    return t(
      "{team} protect leads well ({ppm} pts after leading, {n} matches).",
    )
      .replace("{team}", teamName)
      .replace("{ppm}", leadPpm.toFixed(2))
      .replace("{n}", String(totals.matchesLed));
  }

  return null;
}
