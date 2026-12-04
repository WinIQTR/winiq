"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useLanguage } from "@/components/language-provider";
import { MarketLineMoveBlock } from "@/components/market-line-move";
import { MemberProphitFilters } from "@/components/member-prophit-filters";
import { MemberProphitWhy } from "@/components/member-prophit-why";
import { MatchFormTip } from "@/components/match-form-tip";
import type { MarketLineMove } from "@/lib/market-line-move-shared";
import { buildMatchFormTip, type FormResult } from "@/lib/member-match-insight";
import { suggestUnitSize } from "@/lib/member-v2-desk";
import {
  buildValueWhyDrivers,
  DEFAULT_PROPHIT_FILTER,
  isMatchResultMarket,
  outcomeForMarketMode,
  passesProphitFilter,
  type ProphitFilterState,
} from "@/modules/prophit-filters";
import { valueOuShortlistHint } from "@/modules/ou-checklist";

import styles from "./member-value-opportunities.module.css";

export type MemberValueOpportunity = {
  matchId: number;
  homeTeam: string;
  awayTeam: string;
  homeTeamLogo: string | null;
  awayTeamLogo: string | null;
  leagueName: string;
  kickoffIso: string;
  kickoffLabel: string;
  market: string;
  selection: string;
  marketLabel: string;
  modelOdds: number | null;
  confidenceScore: number;
  href: string;
  lineMove?: MarketLineMove | null;
  homeRecentResults?: FormResult[];
  awayRecentResults?: FormResult[];
  homeVenueResults?: FormResult[];
  awayVenueResults?: FormResult[];
  bestOdds?: number | null;
  fairOdds?: number | null;
  expectedValue?: number | null;
  marketEdge?: number | null;
  bookmakerName?: string | null;
  /** Decision-engine mode tags (same model, different thresholds). */
  betModes?: Array<"smart" | "high_return">;
  uncertaintyBuffer?: number | null;
  conservativeEv?: number | null;
};

type SortKey = "confidence" | "odds" | "kickoff" | "ev";
type ConfidenceFloor = "all" | "75" | "85" | "95";
type BetModeFilter = "all" | "smart" | "high_return";

function TeamLogo({ src, name }: { src: string | null; name: string }) {
  if (src) {
    return <Image className={styles.logo} src={src} alt="" width={36} height={36} />;
  }
  return <span className={styles.logoFall}>{name.slice(0, 2).toUpperCase()}</span>;
}

function toneFor(score: number): "high" | "mid" | "low" {
  if (score >= 85) return "high";
  if (score >= 75) return "mid";
  return "low";
}

export function MemberValueOpportunities({
  opportunities,
  mode = "confidence",
}: {
  opportunities: MemberValueOpportunity[];
  mode?: "confidence" | "value";
}) {
  const { t, locale } = useLanguage();
  const isValue = mode === "value";
  const [sort, setSort] = useState<SortKey>(isValue ? "ev" : "confidence");
  const [league, setLeague] = useState("ALL");
  const [market, setMarket] = useState("ALL");
  const [confidenceFloor, setConfidenceFloor] = useState<ConfidenceFloor>("all");
  const [betMode, setBetMode] = useState<BetModeFilter>("all");
  const [prophitFilter, setProphitFilter] =
    useState<ProphitFilterState>(DEFAULT_PROPHIT_FILTER);

  const leagues = useMemo(() => {
    const names = [...new Set(opportunities.map((item) => item.leagueName))];
    return names.sort((a, b) => a.localeCompare(b, "tr"));
  }, [opportunities]);

  const markets = useMemo(() => {
    const names = [...new Set(opportunities.map((item) => item.market).filter(Boolean))];
    return names.sort((a, b) => a.localeCompare(b, "en"));
  }, [opportunities]);

  const filtered = useMemo(() => {
    const floor =
      confidenceFloor === "all" ? 0 : Number(confidenceFloor);
    const rows = opportunities.filter((item) => {
      if (league !== "ALL" && item.leagueName !== league) return false;
      if (market !== "ALL" && item.market !== market) return false;
      if (item.confidenceScore < floor) return false;
      if (
        betMode !== "all" &&
        !(item.betModes ?? []).includes(betMode)
      ) {
        return false;
      }

      const odds = item.bestOdds ?? item.modelOdds ?? item.fairOdds ?? null;
      const impliedFromOdds =
        item.fairOdds != null && item.fairOdds > 1
          ? 100 / item.fairOdds
          : item.modelOdds != null && item.modelOdds > 1
            ? 100 / item.modelOdds
            : null;
      const probability = impliedFromOdds ?? (isValue ? null : item.confidenceScore);
      if (
        !passesProphitFilter(
          {
            odds,
            probability,
            outcome: null,
          },
          prophitFilter,
        )
      ) {
        return false;
      }
      return true;
    });

    rows.sort((a, b) => {
      if (sort === "odds") {
        return (a.bestOdds ?? a.modelOdds ?? 99) - (b.bestOdds ?? b.modelOdds ?? 99);
      }
      if (sort === "kickoff") {
        return new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime();
      }
      if (sort === "ev") {
        return (b.expectedValue ?? -99) - (a.expectedValue ?? -99);
      }
      return b.confidenceScore - a.confidenceScore;
    });

    return rows;
  }, [
    opportunities,
    sort,
    league,
    market,
    confidenceFloor,
    betMode,
    prophitFilter,
    isValue,
  ]);

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="value-opportunities-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow} data-no-translate>
            WINIQ · {isValue ? "VALUE BETS" : t("VALUE PICKS")}
          </p>
          <h1 id="value-opportunities-title">
            {isValue ? t("Market value opportunities") : t("High-confidence opportunities")}
          </h1>
          <p>
            {isValue
              ? t(
                  "Bookmaker odds vs model fair odds. Positive edge only — open a match for full analysis.",
                )
              : t(
                  "A simple list ordered by model odds and confidence score. No market jargon — just clear picks.",
                )}
          </p>
        </div>
      </section>

      <MemberProphitFilters
        value={prophitFilter}
        onChange={setProphitFilter}
        idPrefix="member-value-prophit"
      />

      <section className={styles.controls} aria-label={t("Opportunity filters")}>
        <div className={styles.countBlock}>
          <span className={styles.countIcon} aria-hidden>
            📅
          </span>
          <div>
            <div>
              <strong>
                {t("Today")} {filtered.length} {t("opportunities")}
              </strong>
            </div>
            <span>{t("Filtered list for the current window")}</span>
          </div>
        </div>

        <div className={styles.filters}>
          <label className={styles.field}>
            <span>{t("Sort")}</span>
            <select
              value={sort}
              aria-label={t("Sort")}
              onChange={(event) => setSort(event.target.value as SortKey)}
            >
              {isValue ? <option value="ev">{t("Expected value")}</option> : null}
              <option value="confidence">
                {isValue ? t("Value score") : t("Confidence score")}
              </option>
              <option value="odds">{isValue ? t("Best odds") : t("Model odds")}</option>
              <option value="kickoff">{t("Kickoff")}</option>
            </select>
          </label>
          {isValue ? (
            <label className={styles.field}>
              <span>{t("Bet mode")}</span>
              <select
                value={betMode}
                aria-label={t("Bet mode")}
                onChange={(event) => setBetMode(event.target.value as BetModeFilter)}
              >
                <option value="all">{t("All modes")}</option>
                <option value="smart">{t("Smart Bet")}</option>
                <option value="high_return">{t("High Return")}</option>
              </select>
            </label>
          ) : null}
          <label className={styles.field}>
            <span>{t("Confidence score")}</span>
            <select
              value={confidenceFloor}
              aria-label={t("Confidence filter")}
              onChange={(event) => setConfidenceFloor(event.target.value as ConfidenceFloor)}
            >
              <option value="all">{t("All")}</option>
              <option value="75">75%+</option>
              <option value="85">85%+</option>
              <option value="95">95%+</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>{t("League")}</span>
            <select
              value={league}
              aria-label={t("League")}
              onChange={(event) => setLeague(event.target.value)}
            >
              <option value="ALL">{t("All Leagues")}</option>
              {leagues.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>{t("Market")}</span>
            <select
              value={market}
              aria-label={t("Market")}
              onChange={(event) => setMarket(event.target.value)}
            >
              <option value="ALL">{t("All markets")}</option>
              {markets.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.chipRow} role="toolbar" aria-label={t("Opportunity filters")}>
          {isValue ? (
            <button
              type="button"
              className={styles.chip}
              aria-pressed={sort === "ev"}
              onClick={() => setSort("ev")}
            >
              {t("Expected value")}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.chip}
            aria-pressed={sort === "confidence"}
            onClick={() => setSort("confidence")}
          >
            {isValue ? t("Value score") : t("Confidence score")}
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={sort === "odds"}
            onClick={() => setSort("odds")}
          >
            {isValue ? t("Best odds") : t("Model odds")}
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={confidenceFloor === "85"}
            onClick={() => setConfidenceFloor(confidenceFloor === "85" ? "all" : "85")}
          >
            85%+
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={league !== "ALL"}
            onClick={() => setLeague("ALL")}
          >
            {league === "ALL" ? t("League") : league}
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={market !== "ALL"}
            onClick={() => setMarket("ALL")}
          >
            {market === "ALL" ? t("Market") : market}
          </button>
        </div>
      </section>

      <div className={styles.grid}>
        {filtered.length ? (
          filtered.map((item, index) => {
            const tone = toneFor(item.confidenceScore);
            const confidenceLabel =
              tone === "high"
                ? t("High confidence")
                : tone === "mid"
                  ? t("Attention: Medium confidence")
                  : t("Low confidence");
            const tip = isValue
              ? suggestUnitSize({
                  conservativeEv: item.conservativeEv ?? null,
                  uncertaintyBuffer: item.uncertaintyBuffer ?? null,
                  expectedValuePct: item.expectedValue ?? null,
                })
              : null;
            let marketLabel = item.marketLabel;
            if (
              prophitFilter.marketMode === "double_chance" &&
              isMatchResultMarket(item.market)
            ) {
              const mapped = outcomeForMarketMode(item.selection, "double_chance");
              marketLabel = `${t("Double Chance")} · ${mapped.selection}`;
            }
            const whyDrivers = buildValueWhyDrivers({
              market: item.market,
              selection:
                prophitFilter.marketMode === "double_chance" &&
                isMatchResultMarket(item.market)
                  ? outcomeForMarketMode(item.selection, "double_chance").selection
                  : item.selection,
              expectedValue: item.expectedValue,
              marketEdge: item.marketEdge,
              confidenceScore: item.confidenceScore,
              modelOdds: item.modelOdds ?? item.fairOdds,
              bestOdds: item.bestOdds,
            });
            const fair = item.fairOdds ?? item.modelOdds;
            const modelProbability =
              fair != null && fair > 1 ? 100 / fair : null;
            const ouHint = valueOuShortlistHint({
              market: item.market,
              selection: item.selection,
              modelProbability,
            });
            return (
              <article className={styles.card} key={`${item.matchId}-${item.market}-${item.selection}`}>
                <div className={styles.cardTop}>
                  <span className={styles.rank}>#{index + 1}</span>
                  <span className={styles.leagueRow}>{item.leagueName}</span>
                  <span className={styles.kickoff}>{item.kickoffLabel}</span>
                </div>
                {ouHint ? (
                  <p
                    className={styles.ouHint}
                    data-eligible={ouHint.eligible ? "true" : undefined}
                  >
                    {locale === "tr" ? ouHint.labelTr : ouHint.labelEn}
                  </p>
                ) : null}

                <div className={styles.matchup}>
                  <div className={styles.team}>
                    <TeamLogo src={item.homeTeamLogo} name={item.homeTeam} />
                    <strong>{item.homeTeam}</strong>
                  </div>
                  <span className={styles.versus}>VS</span>
                  <div className={styles.team}>
                    <TeamLogo src={item.awayTeamLogo} name={item.awayTeam} />
                    <strong>{item.awayTeam}</strong>
                  </div>
                </div>

                <MemberProphitWhy drivers={whyDrivers} />

                <div className={styles.stats}>
                  <div className={styles.stat}>
                    <span>{t("Market & selection")}</span>
                    <strong title={marketLabel}>{marketLabel}</strong>
                  </div>
                  {isValue ? (
                    <>
                      <div className={styles.stat}>
                        <span>{t("Model odds")}</span>
                        <em>{item.fairOdds != null ? item.fairOdds.toFixed(2) : "—"}</em>
                      </div>
                      <div className={styles.stat}>
                        <span>{t("Betting odds")}</span>
                        <em>{item.bestOdds != null ? item.bestOdds.toFixed(2) : "—"}</em>
                      </div>
                      <div className={styles.evBox}>
                        <span>{t("Value / EV")}</span>
                        <em>
                          {(item.marketEdge ?? 0) >= 0 ? "+" : ""}
                          %{(item.marketEdge ?? 0).toFixed(1)} /{" "}
                          {(item.expectedValue ?? 0) >= 0 ? "+" : ""}
                          %{(item.expectedValue ?? 0).toFixed(1)}
                        </em>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={styles.stat}>
                        <span>{t("Model odds")}</span>
                        <em>{item.modelOdds != null ? item.modelOdds.toFixed(2) : "—"}</em>
                      </div>
                      <div className={styles.stat}>
                        <MarketLineMoveBlock move={item.lineMove} />
                      </div>
                      <div className={styles.evBox}>
                        <span>{t("Confidence")}</span>
                        <em>%{item.confidenceScore.toFixed(0)}</em>
                      </div>
                    </>
                  )}
                </div>

                <div className={styles.evalBlock}>
                  <small>{t("Model evaluation")}</small>
                  <MatchFormTip
                    tip={buildMatchFormTip(
                      {
                        homeTeam: item.homeTeam,
                        awayTeam: item.awayTeam,
                        homeRecentResults: item.homeRecentResults,
                        awayRecentResults: item.awayRecentResults,
                        homeVenueResults: item.homeVenueResults,
                        awayVenueResults: item.awayVenueResults,
                      },
                      t,
                    )}
                    className={styles.formTip}
                  />
                  {tip ? (
                    <span className={styles.formTip}>
                      {tip.units > 0 ? `${tip.units}u` : "0u"} ·{" "}
                      {tip.action === "play"
                        ? t("Play now")
                        : tip.action === "watch"
                          ? t("Watch price")
                          : t("Skip")}{" "}
                      — {t(tip.note)}
                    </span>
                  ) : null}
                </div>

                <div className={styles.footerRow}>
                  <span className={styles.confidencePill} data-tone={tone}>
                    {tone === "mid" ? "⚠ " : ""}
                    {confidenceLabel}
                  </span>
                  {isValue ? (
                    <span className={styles.bookmaker}>
                      {t("Bookmaker")}: <b>{item.bookmakerName || "—"}</b>
                      {(item.betModes?.length ?? 0) > 0
                        ? ` · ${(item.betModes ?? [])
                            .map((mode) =>
                              mode === "smart" ? t("Smart Bet") : t("High Return"),
                            )
                            .join(" · ")}`
                        : ""}
                    </span>
                  ) : null}
                </div>

                <Link className={styles.cta} href={item.href}>
                  {t("View match analysis")} →
                </Link>
              </article>
            );
          })
        ) : (
          <div className={styles.empty}>
            {t("No high-confidence opportunities are available right now.")}
          </div>
        )}
      </div>
    </div>
  );
}
