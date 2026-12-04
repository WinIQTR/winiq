"use client";

import {
  Fragment,
  useMemo,
  useState,
} from "react";

import styles from "./predictions-workspace.module.css";
import { useLanguage } from "@/components/language-provider";
import {
  ExpandablePredictionList,
} from "@/components/expandable-prediction-list";
import {
  AdminFixtureMatchCard,
} from "@/components/admin-fixture-match-card";

import {
  getTopPickReliability,
  type DashboardPrediction,
} from "@/lib/prediction-dashboard-shared";

import type {
  PredictionSelectionAuditRecord,
} from "@/lib/prediction-selection-audit-snapshot";

import {
  mergeFixturesWithPublishedPredictions,
  selectAndSortAllMatches,
  selectAndSortFinishedMatches,
  selectUpcomingFixtureWindow,
  type AllMatchesFixture,
} from "@/lib/all-matches-fixtures";

import type { EuropeCupContextBundle } from "@/lib/europe-cup-shared";
import { EuropePostLeaguePanel } from "@/components/europe-post-league-panel";

type PredictionsWorkspaceProps = {
  predictions:
    DashboardPrediction[];

  fixtures:
    AllMatchesFixture[];

  selectionAudits:
    PredictionSelectionAuditRecord[];

  europeCupContext?:
    EuropeCupContextBundle | null;

  workspaceMode?:
    | "PREDICTIONS"
    | "FINISHED_RESULTS";
};

type WorkspaceView =
  | "RECOMMENDED"
  | "ALL_FIXTURES"
  | "FINISHED";

type FixtureWindowWeeks = 1 | 2 | 3;

type QuickFilter =
  | "ALL"
  | "TOP_5"
  | "FAIR_ODDS"
  | "HIGH_CONFIDENCE"
  | "HOME"
  | "AWAY";

const ISTANBUL_TIME_ZONE =
  "Europe/Istanbul";

function toIstanbulDateKey(
  value: Date,
): string {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone:
          ISTANBUL_TIME_ZONE,
      },
    ).formatToParts(value);

  const getPart =
    (type: Intl.DateTimeFormatPartTypes) =>
      parts.find(
        (part) =>
          part.type === type,
      )?.value ?? "";

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
}

function getPredictionDateKeys(
  predictions: DashboardPrediction[],
  fixtures: AllMatchesFixture[] = [],
): string[] {
  return [...new Set([
    ...predictions.map((prediction) =>
      toIstanbulDateKey(prediction.kickoffAt),
    ),
    ...fixtures.map((fixture) =>
      toIstanbulDateKey(fixture.kickoffAt),
    ),
  ])].sort();
}

function getClosestAvailableDateKey(
  dateKeys: string[],
  requestedDateKey: string,
): string | null {
  if (dateKeys.length === 0) return null;
  if (dateKeys.includes(requestedDateKey)) return requestedDateKey;

  const requestedTime = Date.parse(`${requestedDateKey}T12:00:00Z`);

  return [...dateKeys].sort((first, second) => {
    const firstDistance = Math.abs(Date.parse(`${first}T12:00:00Z`) - requestedTime);
    const secondDistance = Math.abs(Date.parse(`${second}T12:00:00Z`) - requestedTime);
    return firstDistance - secondDistance || first.localeCompare(second);
  })[0] ?? null;
}

function formatCalendarDate(
  dateKey: string,
  locale: "en" | "tr",
): string {
  const [
    year,
    month,
    day,
  ] = dateKey
    .split("-")
    .map(Number);

  return new Intl.DateTimeFormat(
    locale === "tr" ? "tr-TR" : "en-US",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(
    new Date(
      Date.UTC(
        year,
        month - 1,
        day,
      ),
    ),
  );
}

function matchesTeamSearch(
  homeTeam: string,
  awayTeam: string,
  query: string,
  locale: "en" | "tr",
): boolean {
  const normalizedQuery = query.trim().toLocaleLowerCase(
    locale === "tr" ? "tr-TR" : "en-US",
  );

  if (!normalizedQuery) return true;

  const teams = `${homeTeam} ${awayTeam}`.toLocaleLowerCase(
    locale === "tr" ? "tr-TR" : "en-US",
  );

  return teams.includes(normalizedQuery);
}

export function PredictionsWorkspace({
  predictions,
  fixtures,
  selectionAudits,
  europeCupContext = null,
  workspaceMode = "PREDICTIONS",
}: PredictionsWorkspaceProps) {
  const { locale, t } = useLanguage();
  const europeByTeamId = europeCupContext?.byTeamId ?? {};

  const [
    workspaceView,
    setWorkspaceView,
  ] = useState<WorkspaceView>(
    workspaceMode === "FINISHED_RESULTS"
      ? "FINISHED"
      : "RECOMMENDED",
  );

  const [
    fixtureWindowWeeks,
    setFixtureWindowWeeks,
  ] = useState<FixtureWindowWeeks>(1);

  const [fixtureWindowStartedAt] = useState(() => new Date());

  const [
    quickFilter,
    setQuickFilter,
  ] =
    useState<QuickFilter>(
      "ALL",
    );

  const todayDateKey =
    toIstanbulDateKey(
      new Date(),
    );

  const predictionDateKeys = getPredictionDateKeys(predictions, fixtures);

  const defaultPredictionDateKey =
    getClosestAvailableDateKey(predictionDateKeys, todayDateKey) ?? todayDateKey;

  const [
    selectedDateKey,
    setSelectedDateKey,
  ] =
    useState<string>(() =>
      getClosestAvailableDateKey(
        getPredictionDateKeys(predictions, fixtures),
        todayDateKey,
      ) ?? todayDateKey,
    );

  const [
    selectedLeague,
    setSelectedLeague,
  ] =
    useState<number | "ALL">(
      "ALL",
    );

  const [
    teamSearch,
    setTeamSearch,
  ] =
    useState<string>(
      "",
    );

  const dataMode =
    predictions[0]
      ?.dataMode ??
    "PREVIEW";

  /*
   * =========================================================
   * AVAILABLE LEAGUES
   * =========================================================
   */

  const leagues =
    useMemo(
      () => {
        const map =
          new Map<
            number,
            string
          >();

        for (const prediction of predictions) {
          map.set(
            prediction.leagueApiId,
            prediction.leagueName,
          );
        }

        for (const fixture of fixtures) {
          map.set(
            fixture.leagueApiId,
            fixture.leagueName,
          );
        }

        return [
          ...map.entries(),
        ]
          .map(
            (
              [
                apiId,
                name,
              ],
            ) => ({
              apiId,
              name,
            }),
          )
          .sort(
            (
              first,
              second,
            ) =>
              first.name.localeCompare(
                second.name,
                locale,
              ),
          );
      },
      [
        predictions,
        fixtures,
        locale,
      ],
    );

  /*
   * =========================================================
   * FILTERING
   * =========================================================
   */

  const selectedDateFixtures =
    useMemo(
      () => {
        let result = [...fixtures];

        if (selectedLeague !== "ALL") {
          result = result.filter(
            (fixture) => fixture.leagueApiId === selectedLeague,
          );
        }

        result = result.filter((fixture) =>
          matchesTeamSearch(
            fixture.homeTeam,
            fixture.awayTeam,
            teamSearch,
            locale,
          ),
        );

        result = result.filter(
          (fixture) =>
            toIstanbulDateKey(fixture.kickoffAt) === selectedDateKey,
        );

        result.sort(
          (first, second) =>
            first.kickoffAt.getTime() - second.kickoffAt.getTime(),
        );

        return result;
      },
      [fixtures, selectedDateKey, selectedLeague, teamSearch, locale],
    );

  const selectedDatePredictions =
    useMemo(
      () => {
        let result =
          [
            ...predictions,
          ];

        /*
         * LEAGUE
         */

        if (
          selectedLeague !==
          "ALL"
        ) {
          result =
            result.filter(
              (
                prediction,
              ) =>
                prediction.leagueApiId ===
                selectedLeague,
            );
        }

        result =
          result.filter(
            (prediction) =>
              matchesTeamSearch(
                prediction.homeTeam,
                prediction.awayTeam,
                teamSearch,
                locale,
              ),
          );

        /*
         * Takvim filtresi bütün sıralama ve En İyi 5
         * işlemlerinden önce uygulanır. Böylece En İyi 5
         * yalnızca seçili günün maçlarını kapsar.
         */
        result =
          result.filter(
            (
              prediction,
            ) =>
              toIstanbulDateKey(
                prediction.kickoffAt,
              ) ===
              selectedDateKey,
          );

        result.sort(
          (first, second) =>
            first.kickoffAt.getTime() - second.kickoffAt.getTime(),
        );

        return result;
      },
      [predictions, selectedDateKey, selectedLeague, teamSearch, locale],
    );

  /**
   * Tümü = fixture-authoritative day list for the 9 covered leagues.
   * Published picks are interleaved by kickoff; missing picks still appear.
   */
  const selectedDayCompleteRows =
    useMemo(
      () => {
        const predictionById = new Map(
          selectedDatePredictions.map((prediction) => [
            prediction.matchId,
            prediction,
          ]),
        );
        const rows: Array<
          | {
              kind: "prediction";
              matchId: number;
              kickoffAt: Date;
              prediction: DashboardPrediction;
            }
          | {
              kind: "fixture";
              matchId: number;
              kickoffAt: Date;
              fixture: AllMatchesFixture;
            }
        > = selectedDateFixtures.map((fixture) => {
          const prediction = predictionById.get(fixture.matchId);
          if (prediction) {
            return {
              kind: "prediction" as const,
              matchId: fixture.matchId,
              kickoffAt: fixture.kickoffAt,
              prediction,
            };
          }
          return {
            kind: "fixture" as const,
            matchId: fixture.matchId,
            kickoffAt: fixture.kickoffAt,
            fixture,
          };
        });

        for (const prediction of selectedDatePredictions) {
          if (rows.some((row) => row.matchId === prediction.matchId)) continue;
          rows.push({
            kind: "prediction",
            matchId: prediction.matchId,
            kickoffAt: prediction.kickoffAt,
            prediction,
          });
        }

        return rows.sort(
          (left, right) => left.kickoffAt.getTime() - right.kickoffAt.getTime(),
        );
      },
      [selectedDateFixtures, selectedDatePredictions],
    );

  const filteredPredictions =
    useMemo(
      () => {
        let result = [...selectedDatePredictions];

        if (
          quickFilter ===
          "TOP_5"
        ) {
          result =
            [
              ...result,
            ]
              .sort(
                (
                  first,
                  second,
                ) =>
                  (
                    second
                      .topPicks[0]
                      ?.pickScore ??
                    0
                  ) -
                  (
                    first
                      .topPicks[0]
                      ?.pickScore ??
                    0
                  ),
              )
              .slice(
                0,
                5,
              );
        }

        if (
          quickFilter ===
          "FAIR_ODDS"
        ) {
          result =
            result.filter(
              (
                prediction,
              ) =>
                (prediction.topPicks[0]?.fairOdds ?? 0) > 0,
            );
          result.sort((first, second) => (second.topPicks[0]?.fairOdds ?? 0) - (first.topPicks[0]?.fairOdds ?? 0));
        }

        if (
          quickFilter ===
          "HIGH_CONFIDENCE"
        ) {
          result =
            result.filter(
              (
                prediction,
              ) =>
                getTopPickReliability(
                  prediction,
                ) >= 70,
            );
        }

        if (
          quickFilter ===
          "HOME"
        ) {
          result =
            result.filter(
              (
                prediction,
              ) =>
                prediction.predictedOutcome ===
                "HOME",
            );
        }

        if (
          quickFilter ===
          "AWAY"
        ) {
          result =
            result.filter(
              (
                prediction,
              ) =>
                prediction.predictedOutcome ===
                "AWAY",
            );
        }

        if (
        quickFilter !==
        "TOP_5" && quickFilter !== "FAIR_ODDS"
        ) {
          result.sort(
            (
              first,
              second,
            ) =>
              first.kickoffAt.getTime() -
              second.kickoffAt.getTime(),
          );
        }

        return result;
      },
      [
        quickFilter,
        selectedDatePredictions,
      ],
    );

  const isQuickFilterRelaxed =
    filteredPredictions.length === 0 &&
    selectedDatePredictions.length > 0 &&
    quickFilter !== "ALL";

  const visibleRecommendedPredictions = isQuickFilterRelaxed
    ? [...selectedDatePredictions]
        .sort(
          (first, second) =>
            (second.topPicks[0]?.pickScore ?? 0) -
            (first.topPicks[0]?.pickScore ?? 0),
        )
        .slice(0, 5)
    : filteredPredictions;

  const predictionByMatchId =
    useMemo(
      () =>
        new Map(
          predictions.map(
            (prediction) => [
              prediction.matchId,
              prediction,
            ],
          ),
        ),
      [predictions],
    );

  const selectionAuditByMatchId =
    useMemo(
      () =>
        new Map(
          selectionAudits.map(
            (audit) => [
              audit.matchId,
              audit,
            ],
          ),
        ),
      [selectionAudits],
    );

  const allFixtures =
    useMemo(
      () =>
        mergeFixturesWithPublishedPredictions(
          fixtures,
          predictions,
        ),
      [fixtures, predictions],
    );

  const publishedMatchIds =
    useMemo(
      () => new Set(predictionByMatchId.keys()),
      [predictionByMatchId],
    );

  const allUpcomingFixtures =
    useMemo(
      () =>
        selectAndSortAllMatches(
          allFixtures,
          publishedMatchIds,
          "ALL",
        ),
      [allFixtures, publishedMatchIds],
    );

  const windowedUpcomingFixtures =
    useMemo(
      () => {
        return selectUpcomingFixtureWindow(
          allUpcomingFixtures,
          fixtureWindowWeeks,
          fixtureWindowStartedAt,
        );
      },
      [
        allUpcomingFixtures,
        fixtureWindowStartedAt,
        fixtureWindowWeeks,
      ],
    );

  const filteredFixtures =
    useMemo(
      () =>
        windowedUpcomingFixtures.filter(
          (fixture) =>
            (
              selectedLeague === "ALL" ||
              fixture.leagueApiId === selectedLeague
            ) &&
            matchesTeamSearch(
              fixture.homeTeam,
              fixture.awayTeam,
              teamSearch,
              locale,
            ),
        ),
      [
        windowedUpcomingFixtures,
        selectedLeague,
        teamSearch,
        locale,
      ],
    );

  const allFinishedFixtures =
    useMemo(
      () =>
        selectAndSortFinishedMatches(
          allFixtures,
          publishedMatchIds,
          "ALL",
        ),
      [allFixtures, publishedMatchIds],
    );

  const finishedFixtures =
    useMemo(
      () =>
        allFinishedFixtures.filter(
          (fixture) =>
            (
              selectedLeague === "ALL" ||
              fixture.leagueApiId === selectedLeague
            ) &&
            matchesTeamSearch(
              fixture.homeTeam,
              fixture.awayTeam,
              teamSearch,
              locale,
            ),
        ),
      [
        allFinishedFixtures,
        selectedLeague,
        teamSearch,
        locale,
      ],
    );

  const visibleArchiveFixtures =
    workspaceView === "FINISHED"
      ? finishedFixtures
      : filteredFixtures;

  const showCompleteDayList =
    workspaceView === "RECOMMENDED" &&
    quickFilter === "ALL" &&
    !isQuickFilterRelaxed;

  const visibleMatchesCount =
    workspaceView === "RECOMMENDED"
      ? showCompleteDayList
        ? selectedDayCompleteRows.length
        : visibleRecommendedPredictions.length
      : visibleArchiveFixtures.length;

  const visiblePublishedCount =
    workspaceView === "RECOMMENDED"
      ? showCompleteDayList
        ? selectedDayCompleteRows.filter((row) => row.kind === "prediction").length
        : visibleRecommendedPredictions.length
      : visibleArchiveFixtures.filter((fixture) =>
          predictionByMatchId.has(fixture.matchId),
        ).length;

  const hasActiveFilters =
    selectedLeague !== "ALL" ||
    teamSearch.trim().length > 0 ||
    quickFilter !== "ALL" ||
    selectedDateKey !== defaultPredictionDateKey ||
    fixtureWindowWeeks !== 1;

  const resetFilters = () => {
    setSelectedLeague("ALL");
    setTeamSearch("");
    setQuickFilter("ALL");
    setSelectedDateKey(defaultPredictionDateKey);
    setFixtureWindowWeeks(1);
  };

  if (
    predictions.length === 0 &&
    fixtures.length === 0
  ) {
    return (
      <section className="empty-state">
        <h2>
          No predictions found
        </h2>

        <p>
          No prediction data is available.
        </p>
      </section>
    );
  }

  return (
    <div className={workspaceMode === "FINISHED_RESULTS" ? styles.finishedWorkspace : undefined}>
      {workspaceMode === "PREDICTIONS" ? (
      <section className={styles.smartNavigation}>
        <div className={styles.viewSwitch} role="tablist" aria-label={t("Match views")}>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceView === "RECOMMENDED"}
            className={
              workspaceView === "RECOMMENDED"
                ? styles.viewButtonActive
                : styles.viewButton
            }
            onClick={() => setWorkspaceView("RECOMMENDED")}
          >
            <span aria-hidden="true">★</span>
            <strong>{locale === "tr" ? "Önerilen" : "Recommended"}</strong>
            <span>{predictions.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceView === "ALL_FIXTURES"}
            className={
              workspaceView === "ALL_FIXTURES"
                ? styles.viewButtonActive
                : styles.viewButton
            }
            onClick={() => setWorkspaceView("ALL_FIXTURES")}
          >
            <span aria-hidden="true">☰</span>
            <strong>{locale === "tr" ? "Tüm Maçlar" : "All Matches"}</strong>
            <span>{windowedUpcomingFixtures.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceView === "FINISHED"}
            className={
              workspaceView === "FINISHED"
                ? styles.viewButtonActive
                : styles.viewButton
            }
            onClick={() => setWorkspaceView("FINISHED")}
          >
            <span aria-hidden="true">🏁</span>
            <strong>{locale === "tr" ? "Biten Maçlar" : "Finished"}</strong>
            <span>{allFinishedFixtures.length}</span>
          </button>
        </div>

        <div className={styles.colorLegend} role="note">
          <span>
            <i className={styles.legendPublished} aria-hidden="true" />
            {locale === "tr"
              ? "Yeşil satır: Yayımlanmış tahmin"
              : "Green row: Published prediction"}
          </span>
          <span>
            <i className={styles.legendAdvisory} aria-hidden="true" />
            {locale === "tr"
              ? "Amber satır: Yalnızca model danışmanlığı (yayınlanmamış)"
              : "Amber row: Model guidance only (unpublished)"}
          </span>
        </div>

        <p className={styles.viewExplanation}>
          {workspaceView === "RECOMMENDED"
            ? locale === "tr"
              ? "Yalnız kalite kontrollerini geçen resmî tahminler."
              : "Official picks that passed every quality check."
            : workspaceView === "ALL_FIXTURES"
              ? locale === "tr"
                ? "Yalnız henüz başlamamış maçlar. Yeşil resmî öneri, sarı model değerlendirmesidir."
                : "Upcoming, not-started matches only. Green is official; amber is guidance."
              : locale === "tr"
                ? "Tamamlanan maçlar ve yayımlanmış tahmin sonuçları."
                : "Completed fixtures and published prediction results."}
        </p>
      </section>
      ) : (
        <section className={styles.resultsSummary}>
          <div>
            <span>{locale === "tr" ? "SONUÇLANAN" : "COMPLETED"}</span>
            <strong>{allFinishedFixtures.length}</strong>
            <small>{locale === "tr" ? "maç" : "matches"}</small>
          </div>
          <div>
            <span>{locale === "tr" ? "YAYIMLANAN" : "PUBLISHED"}</span>
            <strong>{allFinishedFixtures.filter((fixture) => predictionByMatchId.has(fixture.matchId)).length}</strong>
            <small>{locale === "tr" ? "öneri" : "picks"}</small>
          </div>
          <p>
            {locale === "tr"
              ? "Yayınlanmış öneriler önce, ardından diğer sonuçlar; en yeni maçlar üstte."
              : "Published picks first, followed by other results; newest matches appear first."}
          </p>
        </section>
      )}

      {workspaceMode === "PREDICTIONS" && workspaceView === "ALL_FIXTURES" ? (
        <section className={styles.weekWindow} aria-label={locale === "tr" ? "Maç tarih aralığı" : "Fixture date range"}>
          <div>
            <span>{locale === "tr" ? "GÖSTERİLECEK DÖNEM" : "VISIBLE PERIOD"}</span>
            <strong>
              {locale === "tr"
                ? `Önümüzdeki ${fixtureWindowWeeks} hafta`
                : `Next ${fixtureWindowWeeks} week${fixtureWindowWeeks > 1 ? "s" : ""}`}
            </strong>
          </div>
          <div className={styles.weekWindowButtons}>
            {([1, 2, 3] as const).map((week) => (
              <button
                type="button"
                key={week}
                className={fixtureWindowWeeks === week ? styles.weekWindowActive : styles.weekWindowButton}
                onClick={() => setFixtureWindowWeeks(week)}
              >
                {week} {locale === "tr" ? "Hafta" : week === 1 ? "Week" : "Weeks"}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className={styles.smartToolbar}>
        <label className={styles.searchField}>
          <span>{locale === "tr" ? "Takım ara" : "Search team"}</span>
          <input
            type="search"
            value={teamSearch}
            placeholder={locale === "tr" ? "Takım adı yazın..." : "Type a team name..."}
            onChange={(event) => setTeamSearch(event.target.value)}
          />
        </label>

        <label className={styles.leagueSelect}>
          <span>{locale === "tr" ? "Lig" : "League"}</span>
          <select
            value={selectedLeague}
            onChange={(event) =>
              setSelectedLeague(
                event.target.value === "ALL"
                  ? "ALL"
                  : Number(event.target.value),
              )
            }
          >
            <option value="ALL">
              {locale === "tr" ? "Tüm ligler" : "All leagues"}
            </option>
            {leagues.map((league) => (
              <option key={league.apiId} value={league.apiId}>
                {league.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={styles.resetButton}
          disabled={!hasActiveFilters}
          onClick={resetFilters}
        >
          {locale === "tr" ? "Filtreleri temizle" : "Clear filters"}
        </button>

        {workspaceMode === "PREDICTIONS" ? <div className={styles.toolbarSummary}>
          <span className={dataMode === "LIVE" ? styles.liveBadge : styles.previewBadge}>
            {dataMode === "LIVE"
              ? locale === "tr" ? "CANLI" : "LIVE"
              : locale === "tr" ? "ÖNİZLEME" : "PREVIEW"}
          </span>
          <div>
            <strong>{visibleMatchesCount}</strong>
            <small>
              {locale === "tr" ? "maç" : "matches"}
              {" • "}
              {visiblePublishedCount} {locale === "tr" ? "öneri" : "picks"}
            </small>
          </div>
        </div> : null}
      </section>

      {/* QUICK FILTERS */}

      {workspaceView === "RECOMMENDED" && (
      <div className="quick-filter-bar">
        <button
          type="button"
          className={
            quickFilter ===
            "ALL"
              ? "quick-filter quick-filter-active"
              : "quick-filter"
          }
          onClick={() =>
            setQuickFilter(
              "ALL",
            )
          }
        >
          {locale === "tr" ? "Tümü" : "All"}
        </button>

        <button
          type="button"
          className={
            quickFilter ===
            "TOP_5"
              ? "quick-filter quick-filter-active"
              : "quick-filter"
          }
          onClick={() =>
            setQuickFilter(
              "TOP_5",
            )
          }
        >
          {locale === "tr" ? "En İyi 5" : "Top 5"}
        </button>

        <button
          type="button"
          className={
            quickFilter ===
            "FAIR_ODDS"
              ? "quick-filter quick-filter-active"
              : "quick-filter"
          }
          onClick={() =>
            setQuickFilter(
              "FAIR_ODDS",
            )
          }
        >
          {locale === "tr" ? "En yüksek oran" : "Highest odds"}
        </button>

        <button
          type="button"
          className={
            quickFilter ===
            "HIGH_CONFIDENCE"
              ? "quick-filter quick-filter-active"
              : "quick-filter"
          }
          onClick={() =>
            setQuickFilter(
              "HIGH_CONFIDENCE",
            )
          }
        >
          {locale === "tr" ? "Yüksek Güven" : "High Confidence"}
        </button>

        <button
          type="button"
          className={
            quickFilter ===
            "HOME"
              ? "quick-filter quick-filter-active"
              : "quick-filter"
          }
          onClick={() =>
            setQuickFilter(
              "HOME",
            )
          }
        >
          {locale === "tr" ? "Ev sahibi" : "Home"}
        </button>

        <button
          type="button"
          className={
            quickFilter ===
            "AWAY"
              ? "quick-filter quick-filter-active"
              : "quick-filter"
          }
          onClick={() =>
            setQuickFilter(
              "AWAY",
            )
          }
        >
          {locale === "tr" ? "Deplasman" : "Away"}
        </button>

      </div>
      )}

      {/* CALENDAR + PROBABILITY */}

      {workspaceView === "RECOMMENDED" && (
      <div className="prediction-control-bar">
        <div className={styles.calendarArea}>
          <div className={styles.calendarNavigation}>
          <button
            type="button"
            className={styles.arrowButton}
            aria-label="Previous day"
            disabled={predictionDateKeys.indexOf(selectedDateKey) <= 0}
            onClick={() => {
              const index = predictionDateKeys.indexOf(selectedDateKey);
              if (index > 0) setSelectedDateKey(predictionDateKeys[index - 1]!);
            }}
          >
            ‹
          </button>

          <label className={styles.dateSelector}>
            <span className={styles.dateCopy}>
              <span className={styles.dateStatus}>
                {selectedDateKey === todayDateKey
                  ? "TODAY"
                  : "SELECTED DATE"}
              </span>

              <strong>
                {formatCalendarDate(selectedDateKey, locale)}
              </strong>

              <span className={styles.timeZone}>
                Türkiye Time (UTC+3)
              </span>
            </span>

            <span className={styles.calendarIcon} aria-hidden="true">
              ▦
            </span>

            <input
              type="date"
              value={
                selectedDateKey
              }
              aria-label="Select a date"
              onChange={(
                event,
              ) => {
                if (
                  event.target
                    .value
                ) {
                  setSelectedDateKey(
                    getClosestAvailableDateKey(
                      predictionDateKeys,
                      event.target.value,
                    ) ?? event.target.value,
                  );
                }
              }}
            />
          </label>

          <button
            type="button"
            className={styles.arrowButton}
            aria-label="Next day"
            disabled={
              predictionDateKeys.indexOf(selectedDateKey) ===
              predictionDateKeys.length - 1
            }
            onClick={() => {
              const index = predictionDateKeys.indexOf(selectedDateKey);
              if (index >= 0 && index < predictionDateKeys.length - 1) {
                setSelectedDateKey(predictionDateKeys[index + 1]!);
              }
            }}
          >
            ›
          </button>
          </div>

          {selectedDateKey !== defaultPredictionDateKey && (
            <button
              type="button"
              className={styles.todayButton}
              onClick={() => setSelectedDateKey(defaultPredictionDateKey)}
            >
              {locale === "tr" ? "En yakın maç günü" : "Nearest match day"}
            </button>
          )}
        </div>

      </div>
      )}

      {workspaceMode === "PREDICTIONS" && europeCupContext ? (
        <EuropePostLeaguePanel bundle={europeCupContext} />
      ) : null}

      {workspaceView === "RECOMMENDED" && (
      (showCompleteDayList
        ? selectedDayCompleteRows.length === 0
        : visibleRecommendedPredictions.length === 0) ? (
        <section className="empty-state">
          <h2>
            {locale === "tr" ? "Maç bulunamadı" : "No matches found"}
          </h2>

          <p>
            {locale === "tr"
              ? "Bu günde kapsanan liglerde (İngiltere, İspanya, Türkiye, İtalya, Fransa, Almanya, UCL, UEL, UECL) maç yok. Filtreleri temizleyerek başka bir güne bakabilirsiniz."
              : "No matches in the covered leagues for this day. Clear filters or pick another date."}
          </p>
        </section>
      ) : (
        <div className="predictions-workspace">
          {isQuickFilterRelaxed ? (
            <div className={styles.recommendationFallbackNotice} role="status">
              <strong>{locale === "tr" ? "En iyi mevcut öneriler" : "Best available recommendations"}</strong>
              <span>
                {locale === "tr"
                  ? "Seçtiğiniz kalite filtresini geçen maç olmadığı için bu günün puanı en yüksek 5 tahmini gösteriliyor."
                  : "No match passed the selected quality filter, so the five highest-rated picks for this day are shown."}
              </span>
            </div>
          ) : null}
          {showCompleteDayList ? (
            <div className="prediction-list">
              {selectedDayCompleteRows.map((row) => {
                if (row.kind === "prediction") {
                  return (
                    <ExpandablePredictionList
                      key={row.matchId}
                      predictions={[row.prediction]}
                      showCandidateType
                      europeByTeamId={europeByTeamId}
                    />
                  );
                }

                const selectionAudit =
                  selectionAuditByMatchId.get(row.fixture.matchId);
                const fixture = row.fixture;
                return (
                  <AdminFixtureMatchCard
                    key={row.matchId}
                    fixture={fixture}
                    selectionAudit={selectionAudit}
                    homeEuropeCups={
                      fixture.homeTeamId != null
                        ? europeByTeamId[fixture.homeTeamId]
                        : null
                    }
                    awayEuropeCups={
                      fixture.awayTeamId != null
                        ? europeByTeamId[fixture.awayTeamId]
                        : null
                    }
                    workspaceMode={workspaceMode}
                    compactPending
                  />
                );
              })}
            </div>
          ) : (
            <ExpandablePredictionList
              predictions={visibleRecommendedPredictions}
              showCandidateType
              europeByTeamId={europeByTeamId}
            />
          )}
        </div>
      ))}

      {workspaceView !== "RECOMMENDED" && (
        visibleArchiveFixtures.length === 0 ? (
          <section className="empty-state">
            <h2>No fixtures found</h2>
            <p>
              {workspaceView === "FINISHED"
                ? locale === "tr"
                  ? "Seçili filtrelerde sonuçlanmış maç bulunamadı."
                  : "No completed match was found for the selected filters."
                : locale === "tr"
                  ? "Seçili filtrelerde başlamamış maç bulunamadı."
                  : "No not-started match was found for the selected filters."}
            </p>
          </section>
        ) : (
          <div className={styles.fixtureArchive}>
            {visibleArchiveFixtures.map((fixture, index) => {
              const publishedPrediction =
                predictionByMatchId.get(fixture.matchId);

              const isFirstNonRecommended =
                !publishedPrediction &&
                index > 0 &&
                predictionByMatchId.has(visibleArchiveFixtures[index - 1].matchId);

              const selectionAudit =
                selectionAuditByMatchId.get(fixture.matchId);

              return (
                <Fragment key={fixture.matchId}>
                  {isFirstNonRecommended ? (
                    <div className={styles.fixtureArchiveDivider}>
                      <span aria-hidden="true">⚽</span>
                      {locale === "tr" ? "Diğer Maçlar" : "Other Matches"}
                    </div>
                  ) : null}
                  <AdminFixtureMatchCard
                    fixture={fixture}
                    publishedPrediction={publishedPrediction}
                    selectionAudit={selectionAudit}
                    homeEuropeCups={
                      fixture.homeTeamId != null
                        ? europeByTeamId[fixture.homeTeamId]
                        : null
                    }
                    awayEuropeCups={
                      fixture.awayTeamId != null
                        ? europeByTeamId[fixture.awayTeamId]
                        : null
                    }
                    workspaceMode={workspaceMode}
                  />
                </Fragment>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
