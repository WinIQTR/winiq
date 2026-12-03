import {
  SpecialListBrowse,
  type SpecialListBrowseLabels,
  type SpecialListChipItem,
} from "@/components/special-list-browse";
import {
  SPECIAL_ODDS_BANDS,
  SPECIAL_PROB_MIN_CHIPS,
  type SpecialOddsBandId,
  type SpecialProbMinChip,
} from "@/lib/special-list";
import type {
  SpecialListCandidate,
  SpecialListDataSource,
  SpecialListRange,
} from "@/lib/special-list-shared";

import styles from "./special-list-view.module.css";

export type SpecialListViewProps = {
  surface: "member" | "admin";
  action: string;
  range: SpecialListRange;
  market: string;
  marketOptions: Array<{ value: string; label: string }>;
  rows: SpecialListCandidate[];
  tipsByKey: Record<string, string | null>;
  source?: SpecialListDataSource;
  /** `{id}` placeholder — must be a string (no functions across RSC→client). */
  matchHrefTemplate: string;
  labels: SpecialListLabels;
  locale?: "tr" | "en";
  /** Chip filters (URL: pMin / odds) */
  probMin?: SpecialProbMinChip | null;
  oddsBand?: SpecialOddsBandId | null;
  /** Admin-only extras preserved for filters */
  adminExtras?: {
    sortDate: boolean;
    sortProb: boolean;
    sortOdds: boolean;
    minProb: number | null;
    maxProb: number | null;
  };
};

export type SpecialListLabels = {
  eyebrow: string;
  title: string;
  lead: string;
  blurb: string;
  selectionCount: (n: number) => string;
  benefit1: string;
  benefit2: string;
  benefit3: string;
  matchDate: string;
  betType: string;
  todayMatches: string;
  weekMatches: string;
  showList: string;
  foundCount: (n: number) => string;
  sectionToday: string;
  sectionWeek: string;
  probabilityNote: string;
  betTypeCol: string;
  selectionCol: string;
  modelPrediction: string;
  odds: string;
  viewAnalysis: string;
  empty: string;
  confVeryHigh: string;
  confHigh: string;
  confMedium: string;
  confLow: string;
  sortByDate: string;
  sortByProb: string;
  sortByOdds: string;
  minProb: string;
  maxProb: string;
  snapshotNote: string;
  liveNote: string;
  minModelPct: string;
  oddsRange: string;
  filterAll: string;
  probAtLeast: (n: number) => string;
  oddsLt120: string;
  odds120160: string;
  odds160190: string;
  odds190250: string;
  odds250300: string;
  odds300p: string;
  specialListFilters: string;
  /** `{n}` placeholder for accordion toggle (client-safe). */
  showMorePicksTemplate: string;
  hideMorePicks: string;
  search: string;
  searchPlaceholder: string;
};

function IconCheck() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 12.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconTarget() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function oddsBandLabel(id: SpecialOddsBandId, labels: SpecialListLabels) {
  switch (id) {
    case "lt120":
      return labels.oddsLt120;
    case "120_160":
      return labels.odds120160;
    case "160_190":
      return labels.odds160190;
    case "190_250":
      return labels.odds190250;
    case "250_300":
      return labels.odds250300;
    case "300p":
      return labels.odds300p;
  }
}

function buildChipHref(
  action: string,
  base: Record<string, string | null | undefined>,
  patch: Record<string, string | null | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...base, ...patch })) {
    if (value != null && value !== "") params.set(key, value);
  }
  const text = params.toString();
  return text ? `${action}?${text}` : action;
}

function foundCountTemplateFrom(labels: SpecialListLabels): string {
  const sample = labels.foundCount(987654321);
  if (sample.includes("987654321")) {
    return sample.replaceAll("987654321", "{n}");
  }
  return "{n} selections found";
}

function toBrowseLabels(labels: SpecialListLabels): SpecialListBrowseLabels {
  return {
    matchDate: labels.matchDate,
    betType: labels.betType,
    todayMatches: labels.todayMatches,
    weekMatches: labels.weekMatches,
    showList: labels.showList,
    foundCountTemplate: foundCountTemplateFrom(labels),
    search: labels.search,
    searchPlaceholder: labels.searchPlaceholder,
    sectionToday: labels.sectionToday,
    sectionWeek: labels.sectionWeek,
    probabilityNote: labels.probabilityNote,
    empty: labels.empty,
    betTypeCol: labels.betTypeCol,
    selectionCol: labels.selectionCol,
    modelPrediction: labels.modelPrediction,
    odds: labels.odds,
    viewAnalysis: labels.viewAnalysis,
    confVeryHigh: labels.confVeryHigh,
    confHigh: labels.confHigh,
    confMedium: labels.confMedium,
    confLow: labels.confLow,
    sortByDate: labels.sortByDate,
    sortByProb: labels.sortByProb,
    sortByOdds: labels.sortByOdds,
    minProb: labels.minProb,
    maxProb: labels.maxProb,
    snapshotNote: labels.snapshotNote,
    liveNote: labels.liveNote,
    minModelPct: labels.minModelPct,
    oddsRange: labels.oddsRange,
    specialListFilters: labels.specialListFilters,
    showMorePicksTemplate: labels.showMorePicksTemplate,
    hideMorePicks: labels.hideMorePicks,
  };
}

export function SpecialListView({
  surface,
  action,
  range,
  market,
  marketOptions,
  rows,
  tipsByKey,
  source,
  matchHrefTemplate,
  labels,
  locale = "tr",
  probMin = null,
  oddsBand = null,
  adminExtras,
}: SpecialListViewProps) {
  const queryBase: Record<string, string | null | undefined> = {
    range,
    market,
    pMin: probMin != null ? String(probMin) : null,
    odds: oddsBand,
    sortDate: adminExtras?.sortDate ? "1" : null,
    sortProb: adminExtras?.sortProb ? "1" : null,
    sortOdds: adminExtras?.sortOdds ? "1" : null,
    minProb:
      adminExtras?.minProb != null && !Number.isNaN(adminExtras.minProb)
        ? String(adminExtras.minProb)
        : null,
    maxProb:
      adminExtras?.maxProb != null && !Number.isNaN(adminExtras.maxProb)
        ? String(adminExtras.maxProb)
        : null,
  };

  const probChips: SpecialListChipItem[] = [
    {
      href: buildChipHref(action, queryBase, { pMin: null }),
      label: labels.filterAll,
      active: probMin == null,
    },
    ...SPECIAL_PROB_MIN_CHIPS.map((value) => ({
      href: buildChipHref(action, queryBase, { pMin: String(value) }),
      label: labels.probAtLeast(value),
      active: probMin === value,
    })),
  ];

  const oddsChips: SpecialListChipItem[] = [
    {
      href: buildChipHref(action, queryBase, { odds: null }),
      label: labels.filterAll,
      active: oddsBand == null,
    },
    ...SPECIAL_ODDS_BANDS.map((band) => ({
      href: buildChipHref(action, queryBase, { odds: band.id }),
      label: oddsBandLabel(band.id, labels),
      active: oddsBand === band.id,
    })),
  ];

  const browseLabels = toBrowseLabels(labels);

  return (
    <div className={styles.root} data-surface={surface}>
      <section className={styles.hero} aria-label={labels.title}>
        <div className={styles.heroVisual} aria-hidden>
          <div className={styles.heroPitch} />
          <div className={styles.heroBall} />
        </div>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow} data-no-translate>
            {labels.eyebrow}
          </p>
          <h1 data-no-translate>{labels.title}</h1>
          <p className={styles.lead}>{labels.lead}</p>
          <p className={styles.blurb}>{labels.blurb}</p>
        </div>
        <div className={styles.heroAside}>
          <div className={styles.countCard}>
            <IconTarget />
            <span>{labels.selectionCount(rows.length)}</span>
          </div>
          <ul className={styles.benefits}>
            <li>
              <IconCheck />
              <span>{labels.benefit1}</span>
            </li>
            <li>
              <IconCheck />
              <span>{labels.benefit2}</span>
            </li>
            <li>
              <IconCheck />
              <span>{labels.benefit3}</span>
            </li>
          </ul>
        </div>
      </section>

      <SpecialListBrowse
        action={action}
        range={range}
        market={market}
        marketOptions={marketOptions}
        rows={rows}
        tipsByKey={tipsByKey}
        source={source}
        matchHrefTemplate={matchHrefTemplate}
        labels={browseLabels}
        locale={locale === "en" ? "en" : "tr"}
        probMin={probMin}
        oddsBand={oddsBand}
        probChips={probChips}
        oddsChips={oddsChips}
        adminExtras={adminExtras}
      />
    </div>
  );
}

/** English source strings — LanguageProvider maps them via dictionaries (TR/EN). */
export function buildSpecialListLabels(_locale: "tr" | "en" = "en"): SpecialListLabels {
  return {
    eyebrow: "WINIQ · SPECIAL LIST",
    title: "Special List",
    lead: "Our AI model's highest-probability match picks.",
    blurb:
      "A data-driven shortlist of the strongest model selections for faster analysis.",
    selectionCount: (n) => `${n} selections`,
    benefit1: "Highest-probability matches from the model",
    benefit2: "Analysis based on current form and stats",
    benefit3: "Faster, easier match analysis",
    matchDate: "Match date",
    betType: "Bet type",
    todayMatches: "Today's matches",
    weekMatches: "This week's matches",
    showList: "Show list →",
    foundCount: (n) => `${n} selections found`,
    sectionToday: "Today's matches",
    sectionWeek: "This week's matches",
    probabilityNote: "Probability values are model estimates, not guarantees.",
    betTypeCol: "Bet type",
    selectionCol: "Selection",
    modelPrediction: "Model forecast",
    odds: "Odds",
    viewAnalysis: "View match analysis →",
    empty: "No picks found for this period and bet type.",
    confVeryHigh: "Very high confidence",
    confHigh: "High confidence",
    confMedium: "Medium confidence",
    confLow: "Lower confidence",
    sortByDate: "Sort by date",
    sortByProb: "Sort by probability",
    sortByOdds: "Sort by fair odds",
    minProb: "Min. %",
    maxProb: "Max. %",
    snapshotNote: "Data source: snapshot backup",
    liveNote: "Data source: live cache",
    minModelPct: "Minimum model %",
    oddsRange: "Odds range",
    filterAll: "All",
    probAtLeast: (n) => `≥${n}%`,
    oddsLt120: "1.10+ – 1.20",
    odds120160: "1.20–1.60",
    odds160190: "1.60–1.90",
    odds190250: "1.90–2.50",
    odds250300: "2.50–3.00",
    odds300p: "3.00+",
    specialListFilters: "Special List filters",
    showMorePicksTemplate: "+{n} more picks",
    hideMorePicks: "Hide other picks",
    search: "Search",
    searchPlaceholder: "Search match, team or league...",
  };
}
