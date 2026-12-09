/**
 * Pure dual-team full compare (Genel / Hücum / Pas / Savunma / Diğer).
 * Neon fields only — omit empty rows; never invent Sofascore ratings.
 */

import type { CompareIdealXiBundle } from "@/lib/compare-ideal-xi-shared";
import type { KnowledgePoolFormWindow } from "@/lib/team-knowledge-pool-shared";
import type { KnowledgePoolStatAverages } from "@/lib/team-knowledge-pool-shared";
import type { TeamHubPerformance } from "@/lib/team-hub";

export const TEAM_FULL_COMPARE_VERSION = "team-full-compare@v2";

export type TeamFullCompareSectionId =
  | "general"
  | "attack"
  | "passing"
  | "defense"
  | "other";

export type TeamFullCompareBetter = "higher" | "lower" | "neutral";

export type TeamFullCompareSideMeta = {
  teamId: number;
  teamName: string;
  logoUrl: string | null;
  leagueName: string | null;
  seasonYear: number | null;
};

export type TeamFullCompareSideStats = {
  form: KnowledgePoolFormWindow | null;
  stats: KnowledgePoolStatAverages | null;
  performance: TeamHubPerformance | null;
  /** WinIQ avg rating from Neon (squad / Ideal XI) — skip if null. */
  winiqRating: number | null;
  standingRank: number | null;
  /** Squad-season aggregates (per-game when played known). */
  squad: {
    appearancesSample: number;
    passesPerGame: number | null;
    passAccuracy: number | null;
    keyPassesPerGame: number | null;
    tacklesPerGame: number | null;
    interceptionsPerGame: number | null;
    clearancesPerGame: number | null;
    duelsWonPct: number | null;
    savesPerGame: number | null;
  } | null;
};

export type TeamFullCompareMetric = {
  key: string;
  labelEn: string;
  section: TeamFullCompareSectionId;
  better: TeamFullCompareBetter;
  home: number | null;
  away: number | null;
  /** Display string when numeric formatting needs override (e.g. W-D-L). */
  homeDisplay?: string | null;
  awayDisplay?: string | null;
  digits?: number;
  suffix?: string;
};

export type TeamFullCompareSection = {
  id: TeamFullCompareSectionId;
  labelEn: string;
  metrics: TeamFullCompareMetric[];
};

export type TeamFullCompare = {
  version: typeof TEAM_FULL_COMPARE_VERSION;
  matchId: number;
  home: TeamFullCompareSideMeta;
  away: TeamFullCompareSideMeta;
  sections: TeamFullCompareSection[];
  /** Dual probable / Ideal XI (lineup or season); null when neither side has XI. */
  idealXi: CompareIdealXiBundle | null;
  /** True when at least one metric has both sides. */
  hasData: boolean;
};

export function teamComparePath(matchId: number): string {
  return `/member/matches/${matchId}/compare`;
}

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function perGame(total: number | null, played: number | null): number | null {
  if (total == null || played == null || played <= 0) return null;
  return round(total / played, 2);
}

function rate(part: number | null, whole: number | null): number | null {
  if (part == null || whole == null || whole <= 0) return null;
  return round((part / whole) * 100, 1);
}

export function betterSide(
  home: number | null,
  away: number | null,
  better: TeamFullCompareBetter,
): "home" | "away" | "even" | null {
  if (home == null || away == null || better === "neutral") return null;
  if (!Number.isFinite(home) || !Number.isFinite(away)) return null;
  if (home === away) return "even";
  if (better === "higher") return home > away ? "home" : "away";
  return home < away ? "home" : "away";
}

type MetricDraft = Omit<TeamFullCompareMetric, "home" | "away"> & {
  home: number | null;
  away: number | null;
};

function pushMetric(
  out: MetricDraft[],
  draft: MetricDraft,
) {
  if (draft.home == null && draft.away == null) return;
  if (draft.homeDisplay == null && draft.awayDisplay == null) {
    if (draft.home == null && draft.away == null) return;
  }
  out.push(draft);
}

function formRecordDisplay(form: KnowledgePoolFormWindow | null): string | null {
  if (!form || form.n <= 0) return null;
  return `${form.wins}-${form.draws}-${form.losses}`;
}

function seasonRecordDisplay(perf: TeamHubPerformance | null): string | null {
  if (!perf) return null;
  if (perf.won == null && perf.drawn == null && perf.lost == null) return null;
  return `${perf.won ?? "—"}-${perf.drawn ?? "—"}-${perf.lost ?? "—"}`;
}

/**
 * Build sectioned compare rows from hub + knowledge-pool + squad aggregates.
 * Rows with no data on either side are omitted; empty sections dropped.
 */
export function buildTeamFullCompare(options: {
  matchId: number;
  home: TeamFullCompareSideMeta;
  away: TeamFullCompareSideMeta;
  homeStats: TeamFullCompareSideStats;
  awayStats: TeamFullCompareSideStats;
  idealXi?: CompareIdealXiBundle | null;
}): TeamFullCompare {
  const drafts: MetricDraft[] = [];
  const h = options.homeStats;
  const a = options.awayStats;
  const hp = h.performance;
  const ap = a.performance;
  const hf = h.form;
  const af = a.form;
  const hs = h.stats;
  const as = a.stats;

  const homePlayed = hp?.played ?? hf?.n ?? null;
  const awayPlayed = ap?.played ?? af?.n ?? null;

  // —— Genel ——
  pushMetric(drafts, {
    key: "form_l10",
    labelEn: "Form (L10)",
    section: "general",
    better: "neutral",
    home: hf?.n ?? null,
    away: af?.n ?? null,
    homeDisplay: formRecordDisplay(hf),
    awayDisplay: formRecordDisplay(af),
  });
  pushMetric(drafts, {
    key: "ppg_l10",
    labelEn: "Points per game (L10)",
    section: "general",
    better: "higher",
    home: hf?.ppg ?? null,
    away: af?.ppg ?? null,
    digits: 2,
  });
  pushMetric(drafts, {
    key: "season_record",
    labelEn: "Season W-D-L",
    section: "general",
    better: "neutral",
    home: hp?.won ?? null,
    away: ap?.won ?? null,
    homeDisplay: seasonRecordDisplay(hp),
    awayDisplay: seasonRecordDisplay(ap),
  });
  pushMetric(drafts, {
    key: "played",
    labelEn: "Played",
    section: "general",
    better: "neutral",
    home: homePlayed,
    away: awayPlayed,
    digits: 0,
  });
  pushMetric(drafts, {
    key: "rank",
    labelEn: "League rank",
    section: "general",
    better: "lower",
    home: h.standingRank,
    away: a.standingRank,
    digits: 0,
  });
  pushMetric(drafts, {
    key: "winiq_rating",
    labelEn: "WinIQ rating",
    section: "general",
    better: "higher",
    home: h.winiqRating,
    away: a.winiqRating,
    digits: 2,
  });
  pushMetric(drafts, {
    key: "possession",
    labelEn: "Possession (avg)",
    section: "general",
    better: "higher",
    home: hs?.avgPossession ?? hp?.avgPossession ?? null,
    away: as?.avgPossession ?? ap?.avgPossession ?? null,
    digits: 1,
    suffix: "%",
  });

  // —— Hücum ——
  pushMetric(drafts, {
    key: "gf_avg",
    labelEn: "Goals for (avg)",
    section: "attack",
    better: "higher",
    home: hf?.gfAvg ?? perGame(hp?.goalsFor ?? null, homePlayed),
    away: af?.gfAvg ?? perGame(ap?.goalsFor ?? null, awayPlayed),
    digits: 2,
  });
  pushMetric(drafts, {
    key: "shots",
    labelEn: "Shots (avg)",
    section: "attack",
    better: "higher",
    home: hs?.avgShots ?? hp?.avgShots ?? null,
    away: as?.avgShots ?? ap?.avgShots ?? null,
    digits: 1,
  });
  pushMetric(drafts, {
    key: "sot",
    labelEn: "Shots on target (avg)",
    section: "attack",
    better: "higher",
    home: hs?.avgShotsOnTarget ?? hp?.avgShotsOnTarget ?? null,
    away: as?.avgShotsOnTarget ?? ap?.avgShotsOnTarget ?? null,
    digits: 1,
  });
  pushMetric(drafts, {
    key: "xg",
    labelEn: "xG (avg)",
    section: "attack",
    better: "higher",
    home: hs?.avgXg ?? hp?.avgXg ?? null,
    away: as?.avgXg ?? ap?.avgXg ?? null,
    digits: 2,
  });
  pushMetric(drafts, {
    key: "corners",
    labelEn: "Corners (avg)",
    section: "attack",
    better: "higher",
    home: hs?.avgCorners ?? hp?.avgCorners ?? null,
    away: as?.avgCorners ?? ap?.avgCorners ?? null,
    digits: 1,
  });
  pushMetric(drafts, {
    key: "over25",
    labelEn: "Over 2.5 rate (L10)",
    section: "attack",
    better: "higher",
    home: hf?.over25Rate != null ? round(hf.over25Rate * 100, 1) : null,
    away: af?.over25Rate != null ? round(af.over25Rate * 100, 1) : null,
    digits: 1,
    suffix: "%",
  });
  pushMetric(drafts, {
    key: "btts",
    labelEn: "BTTS rate (L10)",
    section: "attack",
    better: "higher",
    home: hf?.bttsRate != null ? round(hf.bttsRate * 100, 1) : null,
    away: af?.bttsRate != null ? round(af.bttsRate * 100, 1) : null,
    digits: 1,
    suffix: "%",
  });
  pushMetric(drafts, {
    key: "fts",
    labelEn: "Failed to score",
    section: "attack",
    better: "lower",
    home: hp?.failedToScore ?? null,
    away: ap?.failedToScore ?? null,
    digits: 0,
  });
  pushMetric(drafts, {
    key: "offsides",
    labelEn: "Offsides (avg)",
    section: "attack",
    better: "neutral",
    home: hp?.avgOffsides ?? null,
    away: ap?.avgOffsides ?? null,
    digits: 1,
  });

  // —— Pas ——
  pushMetric(drafts, {
    key: "passes",
    labelEn: "Passes (avg)",
    section: "passing",
    better: "higher",
    home: hs?.avgPasses ?? h.squad?.passesPerGame ?? null,
    away: as?.avgPasses ?? a.squad?.passesPerGame ?? null,
    digits: 1,
  });
  pushMetric(drafts, {
    key: "pass_acc",
    labelEn: "Pass accuracy",
    section: "passing",
    better: "higher",
    home: h.squad?.passAccuracy ?? null,
    away: a.squad?.passAccuracy ?? null,
    digits: 1,
    suffix: "%",
  });
  pushMetric(drafts, {
    key: "key_passes",
    labelEn: "Key passes / game",
    section: "passing",
    better: "higher",
    home: h.squad?.keyPassesPerGame ?? null,
    away: a.squad?.keyPassesPerGame ?? null,
    digits: 2,
  });

  // —— Savunma ——
  pushMetric(drafts, {
    key: "ga_avg",
    labelEn: "Goals against (avg)",
    section: "defense",
    better: "lower",
    home: hf?.gaAvg ?? perGame(hp?.goalsAgainst ?? null, homePlayed),
    away: af?.gaAvg ?? perGame(ap?.goalsAgainst ?? null, awayPlayed),
    digits: 2,
  });
  pushMetric(drafts, {
    key: "clean_sheet",
    labelEn: "Clean sheets",
    section: "defense",
    better: "higher",
    home: hp?.cleanSheet ?? null,
    away: ap?.cleanSheet ?? null,
    digits: 0,
  });
  pushMetric(drafts, {
    key: "tackles",
    labelEn: "Tackles / game",
    section: "defense",
    better: "higher",
    home: h.squad?.tacklesPerGame ?? null,
    away: a.squad?.tacklesPerGame ?? null,
    digits: 2,
  });
  pushMetric(drafts, {
    key: "interceptions",
    labelEn: "Interceptions / game",
    section: "defense",
    better: "higher",
    home: h.squad?.interceptionsPerGame ?? null,
    away: a.squad?.interceptionsPerGame ?? null,
    digits: 2,
  });
  pushMetric(drafts, {
    key: "clearances",
    labelEn: "Clearances / game",
    section: "defense",
    better: "higher",
    home: h.squad?.clearancesPerGame ?? null,
    away: a.squad?.clearancesPerGame ?? null,
    digits: 2,
  });
  const homeDuelsPct = h.squad?.duelsWonPct ?? null;
  const awayDuelsPct = a.squad?.duelsWonPct ?? null;
  if (homeDuelsPct != null || awayDuelsPct != null) {
    pushMetric(drafts, {
      key: "duels_won_pct",
      labelEn: "Duels won %",
      section: "defense",
      better: "higher",
      home: homeDuelsPct,
      away: awayDuelsPct,
      digits: 1,
      suffix: "%",
    });
  } else {
    pushMetric(drafts, {
      key: "duels_won_avg",
      labelEn: "Duels won (avg)",
      section: "defense",
      better: "higher",
      home: hs?.avgDuelsWon ?? null,
      away: as?.avgDuelsWon ?? null,
      digits: 1,
    });
  }
  pushMetric(drafts, {
    key: "saves",
    labelEn: "Saves (avg)",
    section: "defense",
    better: "higher",
    home: hs?.avgSaves ?? h.squad?.savesPerGame ?? null,
    away: as?.avgSaves ?? a.squad?.savesPerGame ?? null,
    digits: 1,
  });

  // —— Diğer ——
  pushMetric(drafts, {
    key: "yellow",
    labelEn: "Yellow cards (avg)",
    section: "other",
    better: "lower",
    home: hs?.avgYellowCards ?? hp?.avgYellowCards ?? null,
    away: as?.avgYellowCards ?? ap?.avgYellowCards ?? null,
    digits: 1,
  });
  pushMetric(drafts, {
    key: "red",
    labelEn: "Red cards (avg)",
    section: "other",
    better: "lower",
    home: hs?.avgRedCards ?? hp?.avgRedCards ?? null,
    away: as?.avgRedCards ?? ap?.avgRedCards ?? null,
    digits: 2,
  });
  pushMetric(drafts, {
    key: "fouls",
    labelEn: "Fouls (avg)",
    section: "other",
    better: "lower",
    home: hs?.avgFouls ?? hp?.avgFouls ?? null,
    away: as?.avgFouls ?? ap?.avgFouls ?? null,
    digits: 1,
  });

  const sectionDefs: Array<{ id: TeamFullCompareSectionId; labelEn: string }> =
    [
      { id: "general", labelEn: "General" },
      { id: "attack", labelEn: "Attack" },
      { id: "passing", labelEn: "Passing" },
      { id: "defense", labelEn: "Defense" },
      { id: "other", labelEn: "Other" },
    ];

  const sections: TeamFullCompareSection[] = sectionDefs
    .map((def) => ({
      id: def.id,
      labelEn: def.labelEn,
      metrics: drafts
        .filter((m) => m.section === def.id)
        .map((m) => ({ ...m })),
    }))
    .filter((s) => s.metrics.length > 0);

  return {
    version: TEAM_FULL_COMPARE_VERSION,
    matchId: options.matchId,
    home: options.home,
    away: options.away,
    sections,
    // Always surface home/away shells (logos + honest empty) even when neither XI is ready.
    idealXi: options.idealXi ?? null,
    hasData: sections.some((s) => s.metrics.length > 0),
  };
}

/** Helpers for squad aggregates from season player rows. */
export function buildSquadCompareAggregates(
  rows: Array<{
    appearances: number;
    minutes: number;
    passes: number;
    passAccuracy: number | null;
    keyPasses: number;
    tackles: number;
    interceptions: number;
    clearances: number;
    duels: number;
    duelsWon: number;
    saves: number;
  }>,
  played: number | null,
): TeamFullCompareSideStats["squad"] {
  if (!rows.length) return null;
  const games = played != null && played > 0 ? played : null;
  const sum = (pick: (r: (typeof rows)[number]) => number) =>
    rows.reduce((n, r) => n + pick(r), 0);

  const totalPasses = sum((r) => r.passes);
  const totalKey = sum((r) => r.keyPasses);
  const totalTackles = sum((r) => r.tackles);
  const totalInt = sum((r) => r.interceptions);
  const totalClear = sum((r) => r.clearances);
  const totalDuels = sum((r) => r.duels);
  const totalDuelsWon = sum((r) => r.duelsWon);
  const totalSaves = sum((r) => r.saves);

  const accWeighted: Array<{ acc: number; weight: number }> = [];
  for (const r of rows) {
    if (r.passAccuracy == null || r.passes <= 0) continue;
    accWeighted.push({ acc: r.passAccuracy, weight: r.passes });
  }
  const accDenom = accWeighted.reduce((n, x) => n + x.weight, 0);
  const passAccuracy =
    accDenom > 0
      ? round(
          accWeighted.reduce((n, x) => n + x.acc * x.weight, 0) / accDenom,
          1,
        )
      : null;

  return {
    appearancesSample: rows.length,
    passesPerGame: games != null ? round(totalPasses / games, 1) : null,
    passAccuracy,
    keyPassesPerGame: games != null ? round(totalKey / games, 2) : null,
    tacklesPerGame: games != null ? round(totalTackles / games, 2) : null,
    interceptionsPerGame: games != null ? round(totalInt / games, 2) : null,
    clearancesPerGame: games != null ? round(totalClear / games, 2) : null,
    duelsWonPct: rate(totalDuelsWon, totalDuels),
    savesPerGame: games != null ? round(totalSaves / games, 1) : null,
  };
}

export function formatCompareValue(
  value: number | null,
  display: string | null | undefined,
  digits = 1,
  suffix = "",
): string {
  if (display != null && display !== "") return display;
  if (value == null || !Number.isFinite(value)) return "—";
  const text =
    digits <= 0 ? String(Math.round(value)) : value.toFixed(digits);
  return suffix ? `${text}${suffix}` : text;
}
