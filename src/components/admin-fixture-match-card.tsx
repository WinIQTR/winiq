"use client";

import Image from "next/image";

import { BetMarketCatalogPanel } from "@/components/bet-market-catalog-panel";
import { EuropeCupBadges } from "@/components/europe-cup-badges";
import { FormResultBadge } from "@/components/form-result-badge";
import { useLanguage } from "@/components/language-provider";
import type { AllMatchesFixture } from "@/lib/all-matches-fixtures";
import { buildBetMarketCatalog } from "@/lib/bet-market-catalog";
import type { TeamEuropeCupProfile } from "@/lib/europe-cup-shared";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";
import type { PredictionSelectionAuditRecord } from "@/lib/prediction-selection-audit-snapshot";

import styles from "./admin-fixture-match-card.module.css";

const ISTANBUL_TIME_ZONE = "Europe/Istanbul";

type AdminFixtureMatchCardProps = {
  fixture: AllMatchesFixture;
  publishedPrediction?: DashboardPrediction | null;
  selectionAudit?: PredictionSelectionAuditRecord | null;
  homeEuropeCups?: TeamEuropeCupProfile | null;
  awayEuropeCups?: TeamEuropeCupProfile | null;
  workspaceMode?: "PREDICTIONS" | "FINISHED_RESULTS";
  compactPending?: boolean;
};

type AdvisoryBetOption = {
  key: string;
  market: string;
  selection: string;
  probability: number;
  fairOdds: number;
  explanation: string;
};

function formatKickoffTime(value: Date, locale: "en" | "tr"): string {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: ISTANBUL_TIME_ZONE,
  }).format(value);
}

function formatAuditNumber(value: number | null, suffix = ""): string {
  return value === null || !Number.isFinite(value)
    ? "—"
    : `${value.toFixed(1)}${suffix}`;
}

function getSettlementLabel(
  status: DashboardPrediction["settlementStatus"],
  locale: "en" | "tr",
): string {
  if (status === "WON") return locale === "tr" ? "Kazandı" : "Won";
  if (status === "LOST") return locale === "tr" ? "Kaybetti" : "Lost";
  if (status === "VOID") return locale === "tr" ? "İade" : "Void";
  return locale === "tr" ? "Sonuç bekliyor" : "Pending";
}

function getStatusPresentation(
  fixture: AllMatchesFixture,
  locale: "en" | "tr",
): { label: string; className: string } {
  if (fixture.status === "LIVE") {
    return {
      label: locale === "tr" ? "Canlı" : "Live",
      className: `${styles.status} ${styles.statusLive}`,
    };
  }
  if (
    fixture.status === "FINISHED" ||
    (fixture.homeScore !== null && fixture.awayScore !== null)
  ) {
    const score =
      fixture.homeScore !== null && fixture.awayScore !== null
        ? `${fixture.homeScore}-${fixture.awayScore}`
        : locale === "tr"
          ? "Bitti"
          : "Finished";
    return {
      label: score,
      className: `${styles.status} ${styles.statusFinished}`,
    };
  }
  if (fixture.status === "POSTPONED") {
    return {
      label: locale === "tr" ? "Ertelendi" : "Postponed",
      className: `${styles.status} ${styles.statusFinished}`,
    };
  }
  return {
    label: locale === "tr" ? "Başlamadı" : "Not started",
    className: styles.status,
  };
}

function getAdvisoryMarketLabel(market: string, locale: "en" | "tr"): string {
  if (locale !== "tr") return market;
  return market
    .replace(/^Home Team Goals/i, "Ev Sahibi Takım Golleri")
    .replace(/^Away Team Goals/i, "Deplasman Takım Golleri")
    .replace(/^Total Goals/i, "Toplam Gol")
    .replace(/^Both Teams To Score$/i, "Karşılıklı Gol")
    .replace(/^Double Chance$/i, "Çifte Şans")
    .replace(/^Draw No Bet$/i, "Beraberlikte İade")
    .replace(/^Home Win To Nil$/i, "Ev Sahibi Gol Yemeden Kazanır")
    .replace(/^Away Win To Nil$/i, "Deplasman Gol Yemeden Kazanır")
    .replace(/^Match Result$/i, "Maç Sonucu");
}

function getAdvisorySelectionLabel(
  selection: string,
  locale: "en" | "tr",
): string {
  if (locale !== "tr") return selection;
  switch (selection.toUpperCase()) {
    case "HOME":
      return "EV SAHİBİ";
    case "AWAY":
      return "DEPLASMAN";
    case "DRAW":
      return "BERABERLİK";
    case "YES":
      return "EVET";
    case "NO":
      return "HAYIR";
    case "OVER":
      return "ÜST";
    case "UNDER":
      return "ALT";
    default:
      return selection;
  }
}

function getAdvisoryPredictionLabel(
  fixture: AllMatchesFixture,
  audit: PredictionSelectionAuditRecord,
  locale: "en" | "tr",
): string {
  if (audit.advisoryMarket && audit.advisorySelection) {
    return `${getAdvisoryMarketLabel(audit.advisoryMarket, locale)} • ${getAdvisorySelectionLabel(audit.advisorySelection, locale)}`;
  }
  switch (audit.predictedOutcome) {
    case "HOME":
      return locale === "tr"
        ? `${fixture.homeTeam} kazanır`
        : `${fixture.homeTeam} to win`;
    case "AWAY":
      return locale === "tr"
        ? `${fixture.awayTeam} kazanır`
        : `${fixture.awayTeam} to win`;
    case "DRAW":
      return locale === "tr" ? "Beraberlik" : "Draw";
    default:
      return locale === "tr" ? "Tahmin hesaplanamadı" : "Prediction unavailable";
  }
}

function getPolicyCheckLabel(
  code: string,
  fallback: string,
  locale: "en" | "tr",
): string {
  if (locale !== "tr") return fallback;
  switch (code) {
    case "MODEL":
      return "Üretim modeli";
    case "OUTCOME":
      return "Sonuç politikası";
    case "CONFIDENCE":
      return "Güvenilirlik";
    case "DATA_QUALITY":
      return "Veri kalitesi";
    case "PROBABILITY":
      return "Model olasılığı";
    default:
      return fallback;
  }
}

function poissonUnderProbability(lambda: number, line: 2.5 | 3.5): number {
  const maximumGoals = line === 2.5 ? 2 : 3;
  let total = 0;
  for (let goals = 0; goals <= maximumGoals; goals += 1) {
    let factorial = 1;
    for (let value = 2; value <= goals; value += 1) factorial *= value;
    total += (Math.exp(-lambda) * lambda ** goals) / factorial;
  }
  return total * 100;
}

function createAdvisoryOption(
  key: string,
  market: string,
  selection: string,
  probability: number,
  explanation: string,
): AdvisoryBetOption | null {
  if (!Number.isFinite(probability) || probability <= 0 || probability >= 100) {
    return null;
  }
  return {
    key,
    market,
    selection,
    probability,
    fairOdds: 100 / probability,
    explanation,
  };
}

function buildAdvisoryBetOptions(
  fixture: AllMatchesFixture,
  audit: PredictionSelectionAuditRecord,
  locale: "en" | "tr",
): AdvisoryBetOption[] {
  const options: AdvisoryBetOption[] = [];
  const tr = locale === "tr";
  const add = (option: AdvisoryBetOption | null) => {
    if (option && !options.some((item) => item.key === option.key)) {
      options.push(option);
    }
  };

  if (
    audit.advisoryMarket &&
    audit.advisorySelection &&
    audit.advisoryProbability !== null
  ) {
    add(
      createAdvisoryOption(
        `advisory:${audit.advisoryMarket}:${audit.advisorySelection}`,
        getAdvisoryMarketLabel(audit.advisoryMarket, locale),
        getAdvisorySelectionLabel(audit.advisorySelection, locale),
        audit.advisoryProbability,
        tr
          ? "Modelin bu maç için hesapladığı en güçlü danışma seçeneği."
          : "The model's strongest advisory option for this match.",
      ),
    );
  }

  const home = audit.homeProbability;
  const draw = audit.drawProbability;
  const away = audit.awayProbability;

  if (home !== null && draw !== null && away !== null) {
    const outcomes = [
      {
        key: "HOME",
        label: tr ? `${fixture.homeTeam} kazanır` : `${fixture.homeTeam} to win`,
        probability: home,
      },
      { key: "DRAW", label: tr ? "Beraberlik" : "Draw", probability: draw },
      {
        key: "AWAY",
        label: tr ? `${fixture.awayTeam} kazanır` : `${fixture.awayTeam} to win`,
        probability: away,
      },
    ].sort((a, b) => b.probability - a.probability);
    const best = outcomes[0]!;
    add(
      createAdvisoryOption(
        `1x2:${best.key}`,
        "1X2",
        best.label,
        best.probability,
        tr
          ? "Üç maç sonucu arasındaki en yüksek model olasılığı."
          : "Highest model probability among the three match outcomes.",
      ),
    );

    const doubleChances = [
      { selection: "1X", probability: home + draw },
      { selection: "X2", probability: draw + away },
      { selection: "12", probability: home + away },
    ].sort((a, b) => b.probability - a.probability);
    const doubleChance = doubleChances[0]!;
    add(
      createAdvisoryOption(
        `dc:${doubleChance.selection}`,
        tr ? "Çifte Şans" : "Double Chance",
        doubleChance.selection,
        doubleChance.probability,
        tr
          ? "İki sonucu birlikte kapsayan en yüksek olasılıklı seçenek."
          : "Highest-probability option covering two outcomes.",
      ),
    );
  }

  const homeXg = audit.expectedHomeGoals;
  const awayXg = audit.expectedAwayGoals;
  if (homeXg !== null && awayXg !== null) {
    const totalXg = Math.max(0, homeXg + awayXg);
    const line: 2.5 | 3.5 = totalXg <= 3.15 ? 2.5 : 3.5;
    const under = poissonUnderProbability(totalXg, line);
    const over = 100 - under;
    const totalSelection = under >= over ? "UNDER" : "OVER";
    add(
      createAdvisoryOption(
        `goals:${line}:${totalSelection}`,
        tr ? `Toplam Gol ${line}` : `Total Goals ${line}`,
        getAdvisorySelectionLabel(totalSelection, locale),
        Math.max(under, over),
        tr
          ? `Toplam beklenen gol ${totalXg.toFixed(2)} üzerinden Poisson hesabı.`
          : `Poisson estimate from ${totalXg.toFixed(2)} total expected goals.`,
      ),
    );

    const bttsYes =
      (1 - Math.exp(-Math.max(0, homeXg))) *
      (1 - Math.exp(-Math.max(0, awayXg))) *
      100;
    const bttsSelection = bttsYes >= 50 ? "YES" : "NO";
    add(
      createAdvisoryOption(
        `btts:${bttsSelection}`,
        tr ? "Karşılıklı Gol" : "Both Teams To Score",
        getAdvisorySelectionLabel(bttsSelection, locale),
        Math.max(bttsYes, 100 - bttsYes),
        tr
          ? "İki takımın beklenen gol değerlerinden hesaplanır."
          : "Calculated from both teams' expected-goal values.",
      ),
    );
  }

  return options
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 5);
}

export function AdminFixtureMatchCard({
  fixture,
  publishedPrediction = null,
  selectionAudit = null,
  homeEuropeCups = null,
  awayEuropeCups = null,
  workspaceMode = "PREDICTIONS",
  compactPending = false,
}: AdminFixtureMatchCardProps) {
  const { locale } = useLanguage();
  const localeCode = locale === "tr" ? "tr" : "en";
  const status = getStatusPresentation(fixture, locale);
  const advisoryProbability =
    selectionAudit?.advisoryProbability ??
    selectionAudit?.predictedProbability ??
    null;
  const advisoryBetOptions =
    selectionAudit?.decision === "FILTERED"
      ? buildAdvisoryBetOptions(fixture, selectionAudit, locale)
      : [];

  const marketCatalog = buildBetMarketCatalog({
    matchId: fixture.matchId,
    homeTeam: fixture.homeTeam,
    awayTeam: fixture.awayTeam,
    homeProbability:
      publishedPrediction?.homeProbability ??
      selectionAudit?.homeProbability ??
      null,
    drawProbability:
      publishedPrediction?.drawProbability ??
      selectionAudit?.drawProbability ??
      null,
    awayProbability:
      publishedPrediction?.awayProbability ??
      selectionAudit?.awayProbability ??
      null,
    expectedHomeGoals:
      publishedPrediction?.expectedHomeGoals ??
      selectionAudit?.expectedHomeGoals ??
      null,
    expectedAwayGoals:
      publishedPrediction?.expectedAwayGoals ??
      selectionAudit?.expectedAwayGoals ??
      null,
    confidenceScore:
      publishedPrediction?.confidenceScore ??
      selectionAudit?.confidenceScore ??
      null,
    dataQualityScore: selectionAudit?.dataQualityScore ?? null,
    knownMarkets: publishedPrediction?.popularMarketsSummary,
    locale,
  });

  const calculatedMarketCount = marketCatalog.filter(
    (marketGroup) => marketGroup.available,
  ).length;

  const tone = publishedPrediction
    ? styles.cardPublished
    : selectionAudit?.decision === "ERROR"
      ? styles.cardError
      : styles.cardAdvisory;

  const topPick = publishedPrediction?.topPicks[0];
  const publishedProb = Math.round(
    topPick?.probability ?? publishedPrediction?.confidenceScore ?? 0,
  );

  return (
    <article className={`${styles.card} ${tone}`}>
      <div className={styles.top}>
        <span className={styles.league}>{fixture.leagueName}</span>
        <span className={styles.kickoff}>
          <span className={styles.kickoffIcon} aria-hidden="true">
            📅
          </span>
          {formatKickoffTime(fixture.kickoffAt, locale)}
        </span>
        <div className={styles.statusRow}>
          <span className={status.className}>{status.label}</span>
          {!publishedPrediction ? (
            <span className={styles.disclaimer}>
              <span aria-hidden="true">ℹ</span>
              {locale === "tr"
                ? "Model çıktısıdır, kesin sonuç değildir"
                : "Model output, not a certain result"}
            </span>
          ) : null}
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.teams}>
          <div className={styles.team}>
            {fixture.homeTeamLogo ? (
              <Image
                className={styles.logo}
                src={fixture.homeTeamLogo}
                alt={`${fixture.homeTeam} logo`}
                width={48}
                height={48}
              />
            ) : null}
            <strong className={styles.teamName}>
              {fixture.homeTeam}
              <EuropeCupBadges profile={homeEuropeCups} locale={localeCode} />
            </strong>
            <FormResultBadge results={fixture.homeForm} locale={localeCode} />
          </div>

          <span className={styles.vs}>VS</span>

          <div className={styles.team}>
            {fixture.awayTeamLogo ? (
              <Image
                className={styles.logo}
                src={fixture.awayTeamLogo}
                alt={`${fixture.awayTeam} logo`}
                width={48}
                height={48}
              />
            ) : null}
            <strong className={styles.teamName}>
              {fixture.awayTeam}
              <EuropeCupBadges profile={awayEuropeCups} locale={localeCode} />
            </strong>
            <FormResultBadge results={fixture.awayForm} locale={localeCode} />
          </div>
        </div>

        <div className={styles.decision}>
          {publishedPrediction ? (
            <>
              <div className={styles.decisionHead}>
                <span className={styles.star} aria-hidden="true">
                  ★
                </span>
                {locale === "tr" ? "Yayımlanmış öneri" : "Published pick"}
              </div>
              <span className={styles.okPill}>
                {locale === "tr" ? "Seçim politikasını geçti" : "Passed selection policy"}
              </span>
              {workspaceMode === "FINISHED_RESULTS" ? (
                <span
                  className={`${styles.settlement} ${
                    publishedPrediction.settlementStatus === "LOST"
                      ? styles.settlementLost
                      : publishedPrediction.settlementStatus === "VOID"
                        ? styles.settlementVoid
                        : publishedPrediction.settlementStatus === "PENDING"
                          ? styles.settlementPending
                          : styles.settlementWon
                  }`}
                >
                  {getSettlementLabel(publishedPrediction.settlementStatus, locale)}
                </span>
              ) : null}
              <div className={styles.pickBox}>
                <strong className={styles.pickLabel}>
                  {topPick?.market ?? "1X2"} •{" "}
                  {topPick?.selection ?? publishedPrediction.predictedOutcome}
                </strong>
                <span className={styles.pickProb}>
                  {locale === "tr" ? "Model olasılığı:" : "Model probability:"} %
                  {Number.isFinite(publishedProb)
                    ? publishedProb.toFixed(1).replace(".", ",")
                    : "—"}
                </span>
              </div>
              <div className={styles.metaLine}>
                {publishedPrediction.expectedHomeGoals != null &&
                publishedPrediction.expectedAwayGoals != null ? (
                  <span>
                    xG {publishedPrediction.expectedHomeGoals.toFixed(2)} –{" "}
                    {publishedPrediction.expectedAwayGoals.toFixed(2)}
                  </span>
                ) : null}
              </div>
            </>
          ) : selectionAudit?.decision === "FILTERED" ? (
            <>
              <div className={styles.decisionHead}>
                <span className={styles.star} aria-hidden="true">
                  ★
                </span>
                {locale === "tr" ? "Model Değerlendirmesi" : "Model Evaluation"}
              </div>
              <span className={styles.warnPill}>
                {locale === "tr"
                  ? "Dikkatli incele • Öneri değil"
                  : "Review carefully • Not a recommendation"}
              </span>
              <div className={styles.pickBox}>
                <strong className={styles.pickLabel}>
                  {getAdvisoryPredictionLabel(fixture, selectionAudit, locale)}
                </strong>
                <span className={styles.pickProb}>
                  {locale === "tr" ? "Model olasılığı:" : "Model probability:"} %
                  {formatAuditNumber(advisoryProbability).replace(".", ",")}
                </span>
              </div>
            </>
          ) : selectionAudit?.decision === "ERROR" ? (
            <>
              <span className={styles.errorPill}>
                {locale === "tr" ? "Hesaplama hatası" : "Evaluation error"}
              </span>
              <strong className={styles.pickLabel}>
                {locale === "tr"
                  ? "Model denetimi tamamlanamadı"
                  : "Model audit could not be completed"}
              </strong>
            </>
          ) : compactPending ? (
            <>
              <span className={styles.pendingPill}>
                {locale === "tr" ? "Fikstür · öneri bekleniyor" : "Fixture · pick pending"}
              </span>
              <span className={styles.disclaimer}>
                {locale === "tr"
                  ? "Seçim politikası sonucu henüz yok"
                  : "Selection policy result not available yet"}
              </span>
            </>
          ) : (
            <>
              <span className={styles.pendingPill}>
                {locale === "tr"
                  ? "Değerlendirme bekleniyor"
                  : "Evaluation pending"}
              </span>
              <span className={styles.disclaimer}>
                {locale === "tr"
                  ? "Model gerekçelendirme açıklaması henüz hazır değil."
                  : "Model explanation is not available yet."}
              </span>
            </>
          )}
        </div>
      </div>

      <details className={styles.markets}>
        <summary>
          <span className={styles.marketsSummaryLeft}>
            <span aria-hidden="true">⧉</span>
            {locale === "tr"
              ? "Diğer pazar tahminlerini gör (Tüm pazarlar)"
              : "See other market predictions (All markets)"}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className={styles.marketsCount}>{calculatedMarketCount}</span>
            <span className={styles.marketsChevron} aria-hidden="true">
              ▾
            </span>
          </span>
        </summary>

        <div className={styles.marketsBody}>
          {publishedPrediction ? (
            <div className={styles.panelOk}>
              <strong>
                {locale === "tr" ? "Filtreleri geçti" : "Filters passed"}
              </strong>
              <span>
                {locale === "tr"
                  ? "Bu maç Seçim Politikası V2 kalite kontrollerini geçti. Tüm hesaplanan pazarlar aşağıda."
                  : "This match passed Selection Policy V2. Every calculated market is listed below."}
              </span>
            </div>
          ) : selectionAudit?.decision === "FILTERED" ? (
            <>
              <div className={styles.panelWarn}>
                <strong>
                  {locale === "tr" ? "Yüksek dikkat" : "High caution"}
                </strong>
                <span>
                  {locale === "tr"
                    ? "Bu maç resmî yayın filtresini geçmedi. Renk ve puanlar yalnızca model değerlendirmesidir."
                    : "This match did not pass the official publication filter. Scores are model guidance only."}
                </span>
              </div>
              <div className={styles.metaLine}>
                <span>
                  {locale === "tr" ? "Güven" : "Confidence"}:{" "}
                  {formatAuditNumber(selectionAudit.confidenceScore, "/100")}
                </span>
                <span>
                  {locale === "tr" ? "Veri" : "Data quality"}:{" "}
                  {formatAuditNumber(selectionAudit.dataQualityScore, "/100")}
                </span>
                <span>
                  xG {formatAuditNumber(selectionAudit.expectedHomeGoals)} –{" "}
                  {formatAuditNumber(selectionAudit.expectedAwayGoals)}
                </span>
              </div>
              {advisoryBetOptions.length > 0 ? (
                <div className={styles.optionGrid}>
                  {advisoryBetOptions.map((option, index) => (
                    <article className={styles.optionCard} key={option.key}>
                      <small>
                        0{index + 1} · {option.market}
                      </small>
                      <strong>
                        {locale === "tr" ? "Seçim:" : "Pick:"} {option.selection}
                      </strong>
                      <div className={styles.optionNums}>
                        <span>
                          Model <b>%{option.probability.toFixed(1)}</b>
                        </span>
                        <span>
                          {locale === "tr" ? "Oran" : "Odds"}{" "}
                          <b>{option.fairOdds.toFixed(2)}</b>
                        </span>
                      </div>
                      <p style={{ margin: 0, color: "#64748b", fontSize: "0.75rem" }}>
                        {option.explanation}
                      </p>
                    </article>
                  ))}
                </div>
              ) : null}
              {selectionAudit.checks.length > 0 ? (
                <details className={styles.nestedDetails}>
                  <summary>
                    {locale === "tr"
                      ? `Neden önerilmedi? (${selectionAudit.failedCodes.length})`
                      : `Why not recommended? (${selectionAudit.failedCodes.length})`}
                  </summary>
                  <div className={styles.nestedBody}>
                    <ul className={styles.checks}>
                      {[
                        ...selectionAudit.checks.filter((check) => !check.passed),
                        ...selectionAudit.checks.filter((check) => check.passed),
                      ].map((check) => (
                        <li key={check.code}>
                          <span
                            className={
                              check.passed ? styles.checkPass : styles.checkFail
                            }
                            aria-hidden="true"
                          >
                            {check.passed ? "✓" : "×"}
                          </span>
                          <span>
                            <b>
                              {getPolicyCheckLabel(check.code, check.label, locale)}:
                            </b>{" "}
                            {check.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              ) : null}
            </>
          ) : null}

          {publishedPrediction ? (
            <details className={styles.nestedDetails}>
              <summary>
                {locale === "tr"
                  ? "Önerilen bahisleri göster"
                  : "Show recommended bets"}
              </summary>
              <div className={styles.nestedBody}>
                <div className={styles.optionGrid}>
                  {publishedPrediction.topPicks.slice(0, 5).map((pick, pickIndex) => (
                    <article className={styles.optionCard} key={pick.key}>
                      <small>
                        0{pickIndex + 1} · {pick.market}
                      </small>
                      <strong>
                        {locale === "tr" ? "Seçim:" : "Pick:"} {pick.selection}
                      </strong>
                      <div className={styles.optionNums}>
                        <span>
                          Model <b>%{pick.probability.toFixed(1)}</b>
                        </span>
                        <span>
                          {locale === "tr" ? "Oran" : "Odds"}{" "}
                          <b>{pick.fairOdds?.toFixed(2) ?? "—"}</b>
                        </span>
                      </div>
                      {pick.reasons[0] ? (
                        <p style={{ margin: 0, color: "#64748b", fontSize: "0.75rem" }}>
                          {pick.reasons[0]}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
                {selectionAudit?.checks.length ? (
                  <details className={styles.nestedDetails}>
                    <summary>
                      {locale === "tr" ? "Neden önerildi?" : "Why recommended?"}
                    </summary>
                    <div className={styles.nestedBody}>
                      <ul className={styles.checks}>
                        {selectionAudit.checks.map((check) => (
                          <li key={check.code}>
                            <span
                              className={
                                check.passed ? styles.checkPass : styles.checkFail
                              }
                              aria-hidden="true"
                            >
                              {check.passed ? "✓" : "×"}
                            </span>
                            <span>
                              <b>
                                {getPolicyCheckLabel(
                                  check.code,
                                  check.label,
                                  locale,
                                )}
                                :
                              </b>{" "}
                              {check.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>
                ) : null}
              </div>
            </details>
          ) : null}

          <BetMarketCatalogPanel
            groups={marketCatalog}
            locale={locale}
            finalHomeScore={fixture.homeScore}
            finalAwayScore={fixture.awayScore}
          />
        </div>
      </details>
    </article>
  );
}
