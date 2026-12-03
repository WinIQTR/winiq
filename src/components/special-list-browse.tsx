"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { SpecialListMatchAccordion } from "@/components/special-list-match-accordion";
import {
  filterSpecialListBySearch,
  type SpecialListCandidate,
  type SpecialListDataSource,
  type SpecialListRange,
} from "@/lib/special-list-shared";

import styles from "./special-list-view.module.css";

export type SpecialListChipItem = {
  href: string;
  label: string;
  active: boolean;
};

export type SpecialListBrowseLabels = {
  matchDate: string;
  betType: string;
  todayMatches: string;
  weekMatches: string;
  showList: string;
  /** `{n}` placeholder, e.g. `{n} selections found`. */
  foundCountTemplate: string;
  search: string;
  searchPlaceholder: string;
  sectionToday: string;
  sectionWeek: string;
  probabilityNote: string;
  empty: string;
  betTypeCol: string;
  selectionCol: string;
  modelPrediction: string;
  odds: string;
  viewAnalysis: string;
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
  specialListFilters: string;
  showMorePicksTemplate: string;
  hideMorePicks: string;
};

type AdminExtras = {
  sortDate: boolean;
  sortProb: boolean;
  sortOdds: boolean;
  minProb: number | null;
  maxProb: number | null;
};

type Props = {
  action: string;
  range: SpecialListRange;
  market: string;
  marketOptions: Array<{ value: string; label: string }>;
  rows: SpecialListCandidate[];
  tipsByKey: Record<string, string | null>;
  source?: SpecialListDataSource;
  matchHrefTemplate: string;
  labels: SpecialListBrowseLabels;
  locale: "tr" | "en";
  probMin: number | null;
  oddsBand: string | null;
  probChips: SpecialListChipItem[];
  oddsChips: SpecialListChipItem[];
  adminExtras?: AdminExtras;
};

function IconCalendar() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 3.5V7M16 3.5V7M3.5 10h17" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconBall() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 3.5l2.2 4.2 4.7.6-3.5 3.3.9 4.7L12 14.2 7.7 16.3l.9-4.7-3.5-3.3 4.7-.6L12 3.5z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M16.2 16.2L20 20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconBars() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 18V11M12 18V6M19 18v-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function foundCountLabel(template: string, n: number): string {
  return template.replaceAll("{n}", String(n));
}

export function SpecialListBrowse({
  action,
  range,
  market,
  marketOptions,
  rows,
  tipsByKey,
  source,
  matchHrefTemplate,
  labels,
  locale,
  probMin,
  oddsBand,
  probChips,
  oddsChips,
  adminExtras,
}: Props) {
  const [search, setSearch] = useState("");
  const filteredRows = useMemo(
    () => filterSpecialListBySearch(rows, search),
    [rows, search],
  );
  const sectionTitle = range === "week" ? labels.sectionWeek : labels.sectionToday;

  return (
    <>
      <form className={styles.filters} method="get" action={action}>
        {probMin != null ? <input type="hidden" name="pMin" value={probMin} /> : null}
        {oddsBand ? <input type="hidden" name="odds" value={oddsBand} /> : null}
        <div className={styles.field}>
          <label htmlFor="sl-range">{labels.matchDate}</label>
          <div className={styles.selectWrap}>
            <IconCalendar />
            <select id="sl-range" name="range" defaultValue={range}>
              <option value="day">{labels.todayMatches}</option>
              <option value="week">{labels.weekMatches}</option>
            </select>
            <IconChevron />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="sl-market">{labels.betType}</label>
          <div className={styles.selectWrap}>
            <IconBall />
            <select id="sl-market" name="market" defaultValue={market}>
              {marketOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <IconChevron />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="sl-search">{labels.search}</label>
          <div className={styles.searchWrap}>
            <IconSearch />
            <input
              id="sl-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                // Keep client-side filter; do not GET-submit the range/market form.
                if (event.key === "Enter") event.preventDefault();
              }}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.searchPlaceholder}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
        </div>
        <button className={styles.submit} type="submit">
          {labels.showList}
        </button>
        <span className={styles.found}>{foundCountLabel(labels.foundCountTemplate, filteredRows.length)}</span>

        {adminExtras ? (
          <div className={styles.adminExtras}>
            <label>
              <input type="checkbox" name="sortDate" value="1" defaultChecked={adminExtras.sortDate} />
              {labels.sortByDate}
            </label>
            <label>
              <input type="checkbox" name="sortProb" value="1" defaultChecked={adminExtras.sortProb} />
              {labels.sortByProb}
            </label>
            <label>
              <input type="checkbox" name="sortOdds" value="1" defaultChecked={adminExtras.sortOdds} />
              {labels.sortByOdds}
            </label>
            <label>
              {labels.minProb}
              <input
                type="number"
                name="minProb"
                min={0}
                max={100}
                step={1}
                defaultValue={adminExtras.minProb ?? ""}
              />
            </label>
            <label>
              {labels.maxProb}
              <input
                type="number"
                name="maxProb"
                min={0}
                max={100}
                step={1}
                defaultValue={adminExtras.maxProb ?? ""}
              />
            </label>
          </div>
        ) : null}
      </form>

      <section className={styles.chipPanel} aria-label={labels.specialListFilters}>
        <div className={styles.chipRow}>
          <span className={styles.chipLabel}>{labels.minModelPct}</span>
          <div className={styles.chips} role="group" aria-label={labels.minModelPct}>
            {probChips.map((chip) => (
              <Link
                key={chip.href + chip.label}
                className={styles.chip}
                data-active={chip.active ? "true" : undefined}
                href={chip.href}
                scroll={false}
              >
                {chip.label}
              </Link>
            ))}
          </div>
        </div>
        <div className={styles.chipRow}>
          <span className={styles.chipLabel}>{labels.oddsRange}</span>
          <div className={styles.chips} role="group" aria-label={labels.oddsRange}>
            {oddsChips.map((chip) => (
              <Link
                key={chip.href + chip.label}
                className={styles.chip}
                data-active={chip.active ? "true" : undefined}
                href={chip.href}
                scroll={false}
              >
                {chip.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {source ? (
        <p className={styles.sourceNote}>
          {source === "SNAPSHOT" ? labels.snapshotNote : labels.liveNote}
        </p>
      ) : null}

      <section className={styles.section}>
        <header className={styles.sectionHead}>
          <div>
            <h2>
              <IconBars />
              {sectionTitle}
            </h2>
            <p>{labels.probabilityNote}</p>
          </div>
        </header>

        <SpecialListMatchAccordion
          rows={filteredRows}
          tipsByKey={tipsByKey}
          matchHrefTemplate={matchHrefTemplate}
          labels={{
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
            showMorePicksTemplate: labels.showMorePicksTemplate,
            hideMorePicks: labels.hideMorePicks,
          }}
          locale={locale === "en" ? "en" : "tr"}
        />
      </section>
    </>
  );
}
