import type { BetMarketGroup } from "@/lib/bet-market-catalog";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import type { RollingFormStats } from "@/modules/match-context-engine/rolling-form";
import { OU_CHECKLIST_LINES } from "./types";
import { buildOuFeatureChecklist } from "./build-checklist";
import type { OuChecklistInput, OuFeatureChecklistReport } from "./types";

export type GoalLineRow = {
  line: number;
  overProb: number;
  underProb: number;
};

/** Extract O/U 1.5–3.5 probs from market catalog group 5 (0–1). */
export function lineMarketsFromCatalog(
  groups: readonly BetMarketGroup[],
): GoalLineRow[] {
  const group = groups.find(
    (row) =>
      row.number === 5 ||
      /toplam gol|total goals/i.test(row.title),
  );
  if (!group) return [];

  const rows: GoalLineRow[] = [];
  for (const line of OU_CHECKLIST_LINES) {
    const over = group.options.find(
      (opt) =>
        opt.key === `tg-${line}-ust` ||
        new RegExp(`^${line}(\\.0)?\\s*ÜST`, "i").test(opt.selection),
    );
    const under = group.options.find(
      (opt) =>
        opt.key === `tg-${line}-alt` ||
        new RegExp(`^${line}(\\.0)?\\s*ALT`, "i").test(opt.selection),
    );
    if (!over && !under) continue;
    const overProb =
      over != null ? Math.max(0, Math.min(100, over.probability)) / 100 : 0;
    const underProb =
      under != null
        ? Math.max(0, Math.min(100, under.probability)) / 100
        : Math.max(0, 1 - overProb);
    rows.push({ line, overProb, underProb });
  }
  return rows;
}

function formWindow(
  form: readonly RollingFormStats[] | null | undefined,
  window = 10,
): RollingFormStats | null {
  if (!form?.length) return null;
  return form.find((row) => row.window === window) ?? form[0] ?? null;
}

export function buildOuChecklistInput(options: {
  homeTeam: string;
  awayTeam: string;
  expectedHomeGoals: number | null;
  expectedAwayGoals: number | null;
  lineMarkets?: GoalLineRow[] | null;
  catalogGroups?: readonly BetMarketGroup[] | null;
  homeForm?: readonly RollingFormStats[] | null;
  awayForm?: readonly RollingFormStats[] | null;
}): OuChecklistInput {
  const home = formWindow(options.homeForm);
  const away = formWindow(options.awayForm);
  const fromContext = options.lineMarkets?.length
    ? options.lineMarkets
    : null;
  const fromCatalog =
    !fromContext && options.catalogGroups
      ? lineMarketsFromCatalog(options.catalogGroups)
      : [];
  const lineMarkets = (fromContext ?? fromCatalog)
    .filter((row) =>
      (OU_CHECKLIST_LINES as readonly number[]).includes(row.line),
    )
    .map((row) => ({
      line: row.line,
      overProb: row.overProb,
      underProb: row.underProb,
    }));

  return {
    homeTeam: options.homeTeam,
    awayTeam: options.awayTeam,
    expectedHomeGoals: options.expectedHomeGoals,
    expectedAwayGoals: options.expectedAwayGoals,
    lineMarkets,
    homeOver25Rate: home?.over25Rate ?? null,
    awayOver25Rate: away?.over25Rate ?? null,
    homeGoalsScoredPerGame: home?.goalsForPerGame ?? null,
    awayGoalsScoredPerGame: away?.goalsForPerGame ?? null,
    homeGoalsConcededPerGame: home?.goalsAgainstPerGame ?? null,
    awayGoalsConcededPerGame: away?.goalsAgainstPerGame ?? null,
  };
}

export function buildOuChecklistFromPrediction(options: {
  prediction: Pick<
    DashboardPrediction,
    "homeTeam" | "awayTeam" | "expectedHomeGoals" | "expectedAwayGoals"
  >;
  lineMarkets?: GoalLineRow[] | null;
  catalogGroups?: readonly BetMarketGroup[] | null;
  homeForm?: readonly RollingFormStats[] | null;
  awayForm?: readonly RollingFormStats[] | null;
}): OuFeatureChecklistReport {
  return buildOuFeatureChecklist(
    buildOuChecklistInput({
      homeTeam: options.prediction.homeTeam,
      awayTeam: options.prediction.awayTeam,
      expectedHomeGoals: options.prediction.expectedHomeGoals,
      expectedAwayGoals: options.prediction.expectedAwayGoals,
      lineMarkets: options.lineMarkets,
      catalogGroups: options.catalogGroups,
      homeForm: options.homeForm,
      awayForm: options.awayForm,
    }),
  );
}

/** Parse value/markets selection text into an O/U 1.5–3.5 lean. */
export function parseOuSelection(text: string): {
  line: (typeof OU_CHECKLIST_LINES)[number];
  side: "over" | "under";
} | null {
  const normalized = text
    .normalize("NFKC")
    .replace(/★/g, "")
    .trim();
  const match = normalized.match(
    /(?:^|[\s·|])?(1\.5|2\.5|3\.5)\s*(ÜST|UST|OVER|ALT|UNDER)\b/i,
  );
  if (!match) {
    const alt = normalized.match(
      /\b(OVER|UNDER|ÜST|UST|ALT)\s*(1\.5|2\.5|3\.5)\b/i,
    );
    if (!alt) return null;
    const sideRaw = alt[1]!.toLocaleLowerCase("tr-TR");
    const line = Number(alt[2]) as (typeof OU_CHECKLIST_LINES)[number];
    if (!(OU_CHECKLIST_LINES as readonly number[]).includes(line)) return null;
    const side =
      sideRaw === "over" || sideRaw === "üst" || sideRaw === "ust"
        ? "over"
        : "under";
    return { line, side };
  }
  const line = Number(match[1]) as (typeof OU_CHECKLIST_LINES)[number];
  if (!(OU_CHECKLIST_LINES as readonly number[]).includes(line)) return null;
  const sideRaw = match[2]!.toLocaleLowerCase("tr-TR");
  const side =
    sideRaw === "over" || sideRaw === "üst" || sideRaw === "ust"
      ? "over"
      : "under";
  return { line, side };
}

/**
 * Lightweight value-card signal from selection + model probability (0–100).
 * Does not invent checklist passes — only flags when lean is strong enough
 * to warrant opening the match O/U checklist.
 */
export function valueOuShortlistHint(options: {
  market: string;
  selection: string;
  modelProbability: number | null;
}): {
  line: number;
  side: "over" | "under";
  eligible: boolean;
  labelTr: string;
  labelEn: string;
} | null {
  const isOuMarket =
    /total goals|toplam gol|over\s*\/\s*under|alt\s*\/\s*üst/i.test(
      options.market,
    ) || Boolean(parseOuSelection(options.selection));
  if (!isOuMarket) return null;
  const parsed = parseOuSelection(options.selection);
  if (!parsed) return null;
  const p = options.modelProbability;
  const eligible = p != null && Number.isFinite(p) && p >= 58;
  const sideTr = parsed.side === "over" ? "Üst" : "Alt";
  const sideEn = parsed.side === "over" ? "Over" : "Under";
  return {
    line: parsed.line,
    side: parsed.side,
    eligible,
    labelTr: eligible
      ? `O/U shortlist · ${sideTr} ${parsed.line.toFixed(1)}`
      : `O/U izle · ${sideTr} ${parsed.line.toFixed(1)}`,
    labelEn: eligible
      ? `O/U shortlist · ${sideEn} ${parsed.line.toFixed(1)}`
      : `O/U watch · ${sideEn} ${parsed.line.toFixed(1)}`,
  };
}
