/**
 * O/U 1.5–3.5 feature checklist / value shortlist signals.
 * Inspired by MauroAndretta/AIFootballPredictions (Over 2.5 feature set ideas).
 * Deterministic from Neon/model facts — no ML fork, no fake data, no API burn.
 */

export const OU_CHECKLIST_LINES = [1.5, 2.5, 3.5] as const;
export type OuChecklistLine = (typeof OU_CHECKLIST_LINES)[number];

export type OuSide = "over" | "under";

export type OuChecklistItemStatus = "pass" | "warn" | "fail" | "unknown";

export type OuChecklistItem = {
  key: string;
  labelTr: string;
  labelEn: string;
  status: OuChecklistItemStatus;
  /** Short factual detail (TR). */
  detailTr: string;
};

export type OuLineSignal = {
  line: OuChecklistLine;
  side: OuSide;
  /** Model probability for the chosen side, 0–100. */
  probability: number;
  /** Opposite-side probability 0–100. */
  oppositeProbability: number;
  strength: "strong" | "moderate" | "slight" | "unavailable";
  /** Checklist items evaluated for this line. */
  checklist: OuChecklistItem[];
  passCount: number;
  warnCount: number;
  shortlistEligible: boolean;
};

export type OuFeatureChecklistReport = {
  expectedTotal: number | null;
  lines: OuLineSignal[];
  /** Best shortlist rows (eligible first, then by probability). */
  shortlist: OuLineSignal[];
};

export type OuChecklistInput = {
  homeTeam: string;
  awayTeam: string;
  expectedHomeGoals: number | null;
  expectedAwayGoals: number | null;
  /** Model O/U probs per line (0–1). */
  lineMarkets: Array<{
    line: number;
    overProb: number;
    underProb: number;
  }>;
  /** Optional historical O/U rates 0–100 from form features. */
  homeOver25Rate?: number | null;
  awayOver25Rate?: number | null;
  homeGoalsScoredPerGame?: number | null;
  awayGoalsScoredPerGame?: number | null;
  homeGoalsConcededPerGame?: number | null;
  awayGoalsConcededPerGame?: number | null;
};
