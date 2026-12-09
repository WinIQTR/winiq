/**
 * Pure team knowledge-pool helpers (Sofascore-style intel → WinIQ).
 * Neon samples only — no fake fills. Used by hub, finished-match intel, Signal.
 */

import {
  MEMBER_ODDS_BAND_DEFS,
  mapPublishedOddsToBandKey,
} from "@/lib/member-odds-bands";
import type { StreakFact } from "@/lib/team-streak-facts-shared";

export const TEAM_KNOWLEDGE_POOL_VERSION = "team-knowledge-pool@v1";

export type KnowledgePoolStatAverages = {
  sampleSize: number;
  avgPossession: number | null;
  avgShots: number | null;
  avgShotsOnTarget: number | null;
  avgCorners: number | null;
  avgFouls: number | null;
  avgYellowCards: number | null;
  avgRedCards: number | null;
  avgXg: number | null;
  /** From PlayerMatchPerformance team sums when present. */
  avgPasses: number | null;
  avgDuelsWon: number | null;
  avgSaves: number | null;
};

export type KnowledgePoolFormWindow = {
  n: number;
  wins: number;
  draws: number;
  losses: number;
  ppg: number | null;
  gfAvg: number | null;
  gaAvg: number | null;
  over25Rate: number | null;
  bttsRate: number | null;
  unbeatenStreak: number;
};

export type KnowledgePoolOddsBandRow = {
  bandKey: (typeof MEMBER_ODDS_BAND_DEFS)[number]["key"];
  label: string;
  /** Book implied win % at band mid (1/odds) — not used for historical. */
  sampleSize: number;
  wins: number;
  historicalWinPct: number | null;
};

export type KnowledgePoolOddsContext = {
  /** Current side decimal odds when known. */
  currentOdds: number | null;
  /** 1/odds → expected % from market. */
  impliedWinPct: number | null;
  bandKey: (typeof MEMBER_ODDS_BAND_DEFS)[number]["key"] | null;
  bandLabel: string | null;
  historicalWinPct: number | null;
  historicalSample: number;
  bands: KnowledgePoolOddsBandRow[];
};

export type KnowledgePoolH2hSummary = {
  sampleSize: number;
  wins: number;
  draws: number;
  losses: number;
  gfAvg: number | null;
  gaAvg: number | null;
};

export type KnowledgePoolCompareDelta = {
  key: string;
  labelEn: string;
  home: number | null;
  away: number | null;
  /** Positive = home advantage on that metric. */
  delta: number | null;
};

export type GoalMinuteBin = {
  /** Inclusive start minute (0, 15, 30, …). */
  from: number;
  to: number;
  homeGoals: number;
  awayGoals: number;
};

export type MatchMomentumPoint = {
  minute: number;
  /** Cumulative home − away pressure proxy (−1…1 soft). */
  pressure: number;
  label: string;
};

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round(value: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function buildStatAverages(
  rows: Array<{
    possession?: number | null;
    shots?: number | null;
    shotsOnTarget?: number | null;
    corners?: number | null;
    fouls?: number | null;
    yellowCards?: number | null;
    redCards?: number | null;
    expectedGoals?: number | null;
    passes?: number | null;
    duelsWon?: number | null;
    saves?: number | null;
  }>,
): KnowledgePoolStatAverages {
  const pick = (key: keyof (typeof rows)[number]) =>
    rows
      .map((r) => r[key])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  return {
    sampleSize: rows.length,
    avgPossession: mean(pick("possession")),
    avgShots: mean(pick("shots")),
    avgShotsOnTarget: mean(pick("shotsOnTarget")),
    avgCorners: mean(pick("corners")),
    avgFouls: mean(pick("fouls")),
    avgYellowCards: mean(pick("yellowCards")),
    avgRedCards: mean(pick("redCards")),
    avgXg: mean(pick("expectedGoals")),
    avgPasses: mean(pick("passes")),
    avgDuelsWon: mean(pick("duelsWon")),
    avgSaves: mean(pick("saves")),
  };
}

export function buildFormWindow(
  samples: Array<{ gf: number; ga: number; result: "W" | "D" | "L" }>,
  window = 10,
): KnowledgePoolFormWindow {
  const slice = samples.slice(-window);
  const n = slice.length;
  const wins = slice.filter((s) => s.result === "W").length;
  const draws = slice.filter((s) => s.result === "D").length;
  const losses = slice.filter((s) => s.result === "L").length;
  let unbeatenStreak = 0;
  for (let i = slice.length - 1; i >= 0; i -= 1) {
    if (slice[i]!.result === "L") break;
    unbeatenStreak += 1;
  }
  return {
    n,
    wins,
    draws,
    losses,
    ppg: n ? round((wins * 3 + draws) / n, 2) : null,
    gfAvg: n ? round(mean(slice.map((s) => s.gf)) ?? 0, 2) : null,
    gaAvg: n ? round(mean(slice.map((s) => s.ga)) ?? 0, 2) : null,
    over25Rate: n
      ? round(slice.filter((s) => s.gf + s.ga > 2.5).length / n, 3)
      : null,
    bttsRate: n
      ? round(slice.filter((s) => s.gf > 0 && s.ga > 0).length / n, 3)
      : null,
    unbeatenStreak,
  };
}

/**
 * Team historical W% when pre-match MATCH_RESULT odds for that side fell in a band.
 */
export function buildOddsBandPerformance(
  rows: Array<{ decimalOdds: number; won: boolean }>,
): KnowledgePoolOddsBandRow[] {
  const buckets = new Map<
    string,
    { wins: number; n: number; label: string }
  >();
  for (const band of MEMBER_ODDS_BAND_DEFS) {
    buckets.set(band.key, { wins: 0, n: 0, label: band.label });
  }
  for (const row of rows) {
    const key = mapPublishedOddsToBandKey(row.decimalOdds);
    if (!key) continue;
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.n += 1;
    if (row.won) bucket.wins += 1;
  }
  return MEMBER_ODDS_BAND_DEFS.map((band) => {
    const bucket = buckets.get(band.key)!;
    return {
      bandKey: band.key,
      label: band.label,
      sampleSize: bucket.n,
      wins: bucket.wins,
      historicalWinPct:
        bucket.n >= 3 ? round((bucket.wins / bucket.n) * 100, 1) : null,
    };
  });
}

export function resolveOddsContext(options: {
  currentOdds: number | null;
  bandRows: KnowledgePoolOddsBandRow[];
}): KnowledgePoolOddsContext {
  const currentOdds =
    options.currentOdds != null &&
    Number.isFinite(options.currentOdds) &&
    options.currentOdds > 1
      ? options.currentOdds
      : null;
  const impliedWinPct =
    currentOdds != null ? round((1 / currentOdds) * 100, 1) : null;
  const bandKey = currentOdds != null ? mapPublishedOddsToBandKey(currentOdds) : null;
  const band = options.bandRows.find((b) => b.bandKey === bandKey) ?? null;
  return {
    currentOdds,
    impliedWinPct,
    bandKey,
    bandLabel: band?.label ?? null,
    historicalWinPct: band?.historicalWinPct ?? null,
    historicalSample: band?.sampleSize ?? 0,
    bands: options.bandRows,
  };
}

export function buildH2hSummary(
  meetings: Array<{ teamGf: number; teamGa: number }>,
): KnowledgePoolH2hSummary {
  const n = meetings.length;
  if (!n) {
    return {
      sampleSize: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      gfAvg: null,
      gaAvg: null,
    };
  }
  let wins = 0;
  let draws = 0;
  let losses = 0;
  for (const m of meetings) {
    if (m.teamGf > m.teamGa) wins += 1;
    else if (m.teamGf < m.teamGa) losses += 1;
    else draws += 1;
  }
  return {
    sampleSize: n,
    wins,
    draws,
    losses,
    gfAvg: round(mean(meetings.map((m) => m.teamGf)) ?? 0, 2),
    gaAvg: round(mean(meetings.map((m) => m.teamGa)) ?? 0, 2),
  };
}

/** Scenario deltas for Signal soft-tilt (home − away). */
export function compareKnowledgePools(options: {
  homeForm: KnowledgePoolFormWindow;
  awayForm: KnowledgePoolFormWindow;
  homeStats: KnowledgePoolStatAverages;
  awayStats: KnowledgePoolStatAverages;
  homeH2h: KnowledgePoolH2hSummary | null;
  awayH2h: KnowledgePoolH2hSummary | null;
}): {
  deltas: KnowledgePoolCompareDelta[];
  /** 0–1 home-favoring unit; null if too thin. */
  unit: number | null;
  note: string;
} {
  const deltas: KnowledgePoolCompareDelta[] = [];
  const push = (
    key: string,
    labelEn: string,
    home: number | null,
    away: number | null,
  ) => {
    deltas.push({
      key,
      labelEn,
      home,
      away,
      delta:
        home != null && away != null && Number.isFinite(home) && Number.isFinite(away)
          ? round(home - away, 3)
          : null,
    });
  };

  push("ppg", "Points per game (L10)", options.homeForm.ppg, options.awayForm.ppg);
  push("gf", "Goals for avg (L10)", options.homeForm.gfAvg, options.awayForm.gfAvg);
  push(
    "ga",
    "Goals against avg (L10)",
    options.homeForm.gaAvg != null ? -options.homeForm.gaAvg : null,
    options.awayForm.gaAvg != null ? -options.awayForm.gaAvg : null,
  );
  push(
    "poss",
    "Possession avg",
    options.homeStats.avgPossession,
    options.awayStats.avgPossession,
  );
  push("shots", "Shots avg", options.homeStats.avgShots, options.awayStats.avgShots);
  push(
    "sot",
    "Shots on target avg",
    options.homeStats.avgShotsOnTarget,
    options.awayStats.avgShotsOnTarget,
  );

  const usable = deltas.filter((d) => d.delta != null);
  const thinForm = options.homeForm.n < 5 || options.awayForm.n < 5;
  if (thinForm || usable.length < 2) {
    return {
      deltas,
      unit: null,
      note: `Knowledge pool thin (home n=${options.homeForm.n}, away n=${options.awayForm.n}).`,
    };
  }

  // Normalize deltas into soft contributions then average → 0–1.
  const scales: Record<string, number> = {
    ppg: 1.2,
    gf: 1.5,
    ga: 1.5,
    poss: 12,
    shots: 5,
    sot: 2.5,
  };
  let sum = 0;
  let count = 0;
  for (const d of usable) {
    const scale = scales[d.key] ?? 1;
    const contrib = Math.max(-1, Math.min(1, (d.delta as number) / scale));
    sum += contrib;
    count += 1;
  }
  const edge = sum / count;
  const unit = round(Math.max(0, Math.min(1, 0.5 + edge / 2)), 4);

  let h2hNote = "";
  if (options.homeH2h && options.homeH2h.sampleSize >= 4) {
    const rate = options.homeH2h.wins / options.homeH2h.sampleSize;
    h2hNote = ` H2H home-view W%=${round(rate * 100, 1)} (n=${options.homeH2h.sampleSize}).`;
  }

  return {
    deltas,
    unit,
    note: `Knowledge pool from form+stats deltas (${usable.length} metrics).${h2hNote}`,
  };
}

export function buildGoalMinuteBins(
  events: Array<{ elapsed: number; teamId: number | null; type: string }>,
  homeTeamId: number,
  awayTeamId: number,
): GoalMinuteBin[] {
  const bins: GoalMinuteBin[] = [
    { from: 0, to: 15, homeGoals: 0, awayGoals: 0 },
    { from: 15, to: 30, homeGoals: 0, awayGoals: 0 },
    { from: 30, to: 45, homeGoals: 0, awayGoals: 0 },
    { from: 45, to: 60, homeGoals: 0, awayGoals: 0 },
    { from: 60, to: 75, homeGoals: 0, awayGoals: 0 },
    { from: 75, to: 90, homeGoals: 0, awayGoals: 0 },
    { from: 90, to: 120, homeGoals: 0, awayGoals: 0 },
  ];

  for (const event of events) {
    if (event.type.toLowerCase() !== "goal") continue;
    const minute = event.elapsed;
    const bin =
      bins.find((b) => minute >= b.from && minute < b.to) ??
      bins[bins.length - 1]!;
    if (event.teamId === homeTeamId) bin.homeGoals += 1;
    else if (event.teamId === awayTeamId) bin.awayGoals += 1;
  }
  return bins;
}

/**
 * Simple pressure proxy from goal/card timeline.
 * Returns null when events are too sparse for an honest chart.
 */
export function buildMomentumProxy(
  events: Array<{
    elapsed: number;
    teamId: number | null;
    type: string;
    detail?: string | null;
  }>,
  homeTeamId: number,
  awayTeamId: number,
): MatchMomentumPoint[] | null {
  const relevant = events
    .filter((e) => {
      const t = e.type.toLowerCase();
      return t === "goal" || t === "card" || t === "var";
    })
    .sort((a, b) => a.elapsed - b.elapsed);

  if (relevant.length < 3) return null;

  let home = 0;
  let away = 0;
  const points: MatchMomentumPoint[] = [{ minute: 0, pressure: 0, label: "KO" }];

  for (const event of relevant) {
    const t = event.type.toLowerCase();
    let weight = 0;
    if (t === "goal") weight = 1;
    else if (t === "card") {
      const red = (event.detail ?? "").toLowerCase().includes("red");
      weight = red ? 0.45 : 0.15;
    } else if (t === "var") weight = 0.25;

    if (event.teamId === homeTeamId) home += weight;
    else if (event.teamId === awayTeamId) away += weight;

    const total = home + away || 1;
    const pressure = round((home - away) / total, 3);
    points.push({
      minute: event.elapsed,
      pressure,
      label: `${event.type}@${event.elapsed}'`,
    });
  }

  return points;
}

export function pickPoolStreakSummary(
  facts: StreakFact[],
  max = 4,
): StreakFact[] {
  return [...facts].sort((a, b) => b.score - a.score).slice(0, max);
}

/** Pairwise bar helpers for finished-match overview. */
export type PairStatRow = {
  key: string;
  labelEn: string;
  home: number | null;
  away: number | null;
  unit?: "%" | "";
};

export function buildPairStatRows(options: {
  home: {
    possession?: number | null;
    shots?: number | null;
    shotsOnTarget?: number | null;
    corners?: number | null;
    fouls?: number | null;
    yellowCards?: number | null;
    redCards?: number | null;
    expectedGoals?: number | null;
    passes?: number | null;
    duelsWon?: number | null;
    saves?: number | null;
  } | null;
  away: {
    possession?: number | null;
    shots?: number | null;
    shotsOnTarget?: number | null;
    corners?: number | null;
    fouls?: number | null;
    yellowCards?: number | null;
    redCards?: number | null;
    expectedGoals?: number | null;
    passes?: number | null;
    duelsWon?: number | null;
    saves?: number | null;
  } | null;
}): PairStatRow[] {
  const h = options.home;
  const a = options.away;
  if (!h && !a) return [];

  const row = (
    key: string,
    labelEn: string,
    home: number | null | undefined,
    away: number | null | undefined,
    unit: "%" | "" = "",
  ): PairStatRow | null => {
    if (home == null && away == null) return null;
    return {
      key,
      labelEn,
      home: home ?? null,
      away: away ?? null,
      unit,
    };
  };

  return [
    row("possession", "Possession", h?.possession, a?.possession, "%"),
    row("shots", "Shots", h?.shots, a?.shots),
    row("sot", "Shots on target", h?.shotsOnTarget, a?.shotsOnTarget),
    row("xg", "xG", h?.expectedGoals, a?.expectedGoals),
    row("corners", "Corners", h?.corners, a?.corners),
    row("fouls", "Fouls", h?.fouls, a?.fouls),
    row("yellow", "Yellow cards", h?.yellowCards, a?.yellowCards),
    row("red", "Red cards", h?.redCards, a?.redCards),
    row("passes", "Passes", h?.passes, a?.passes),
    row("duels", "Duels won", h?.duelsWon, a?.duelsWon),
    row("saves", "Saves", h?.saves, a?.saves),
  ].filter((r): r is PairStatRow => r != null);
}
