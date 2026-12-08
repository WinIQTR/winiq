import { AdminPerformanceTabs } from "@/components/admin-performance-tabs";
import { AdminMetric, AdminPageHeader } from "@/components/admin-ui";
import { PageShell } from "@/components/page-shell";
import { PredictionHistoryWorkspace } from "@/components/prediction-history-workspace";
import { ACTIVE_SEASON_LABEL, ACTIVE_SEASON_YEAR } from "@/config/season";
import { formatLeagueDisplayLabel } from "@/lib/league-display-label";
import { evaluatePredictions } from "@/lib/prediction-evaluation";
import {
  buildPredictionAuditReport,
  softPredictionsToOneXTwo,
} from "@/modules/prediction-audit";
import {
  archiveRowToTrackRecord,
  buildTrackRecordReport,
} from "@/modules/track-record";
import styles from "./evaluation-page.module.css";

function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatSignedPercentage(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function formatMarketName(value: string): string {
  return value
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

function getCalibrationClass(gap: number): string {
  const absoluteGap = Math.abs(gap);
  if (absoluteGap <= 5) return styles.calibrationGood;
  if (absoluteGap <= 10) return styles.calibrationMedium;
  return styles.calibrationPoor;
}

export default async function EvaluationPage() {
  const { summary, predictions } = await evaluatePredictions(
    500,
    ACTIVE_SEASON_YEAR,
  );
  const hasHistoricalData = summary.totalPredictions > 0;
  const uniqueMatches = new Set(predictions.map((prediction) => prediction.matchId)).size;
  const settledBuckets = summary.probabilityBuckets.filter(
    (bucket) => bucket.settledPredictions > 0,
  );
  const weightedCalibrationGap =
    settledBuckets.length > 0
      ? settledBuckets.reduce(
          (total, bucket) =>
            total + Math.abs(bucket.calibrationGap) * bucket.settledPredictions,
          0,
        ) /
        settledBuckets.reduce(
          (total, bucket) => total + bucket.settledPredictions,
          0,
        )
      : 0;

  const auditRows = softPredictionsToOneXTwo(
    predictions.map((prediction) => ({
      matchId: prediction.matchId,
      leagueName: prediction.leagueName,
      kickoffAt: prediction.kickoffAt,
      homeTeam: prediction.homeTeam,
      awayTeam: prediction.awayTeam,
      predictedOutcome: prediction.predictedOutcome,
      predictedProbability: prediction.predictedProbability,
      actualHomeScore: prediction.actualHomeScore,
      actualAwayScore: prediction.actualAwayScore,
      actualOutcome: prediction.actualOutcome,
      isCorrect: prediction.isCorrect,
      modelVersion: prediction.modelVersion,
      publishedAt: prediction.publishedAt,
      firstSeenAt: prediction.publishedAt,
      marketKey: prediction.marketKey,
      selection: prediction.selection,
    })),
  );
  const audit = buildPredictionAuditReport(auditRows);
  const trackRows = predictions
    .map((prediction) =>
      archiveRowToTrackRecord({
        id: prediction.id,
        matchId: prediction.matchId,
        leagueName: prediction.leagueName,
        homeTeam: prediction.homeTeam,
        awayTeam: prediction.awayTeam,
        kickoffAt: prediction.kickoffAt,
        publishedAt: prediction.publishedAt,
        selection: prediction.selection,
        marketKey: prediction.marketKey,
        probability: prediction.predictedProbability,
        fairOdds: prediction.fairOdds,
        marketOdds: prediction.marketOdds,
        result: prediction.result,
        actualOutcome: prediction.actualOutcome,
        actualHomeScore: prediction.actualHomeScore,
        actualAwayScore: prediction.actualAwayScore,
      }),
    )
    .filter((row): row is NonNullable<typeof row> => row !== null);
  const track = buildTrackRecordReport(trackRows);
  const formatRate = (value: number | null) =>
    value === null ? "—" : `${(value * 100).toFixed(1)}%`;
  const formatBrier = (value: number | null) =>
    value === null ? "—" : value.toFixed(4);

  const kickoffRate = formatRate(track.loggedBeforeKickoffRate);
  const hitRate = formatRate(track.hitRate);
  const clvRaw =
    track.clv.meanRawClvPct === null
      ? "—"
      : `${track.clv.meanRawClvPct.toFixed(2)}%`;
  const clvDevig =
    track.clv.meanDeVigClvPct === null
      ? "—"
      : `${track.clv.meanDeVigClvPct.toFixed(2)}%`;
  const valueFlagsLabel = `${track.liveValueFlags}/${track.replayValueFlags}`;

  return (
    <PageShell>
      <main className={styles.page}>
        <AdminPerformanceTabs active="model" />

        <AdminPageHeader
          eyebrow={`WINIQ · PERFORMANS DENETİMİ · ${ACTIVE_SEASON_LABEL}`}
          title="Performans Denetimi"
          subtitle="Yayımlanmış tahminlerin kickoff öncesi arşive göre doğrulanmış denetim özeti. Yalnızca maçtan önce kaydedilen ve sonuçlanan gerçek Neon arşiv verisi kullanılır."
          metric={
            hasHistoricalData ? (
              <AdminMetric
                value={formatPercentage(summary.accuracy)}
                label="Genel isabet"
                tone="accent"
              />
            ) : undefined
          }
        />

        {!hasHistoricalData ? (
          <section className={styles.emptyState}>
            <h2>Henüz sonuçlanmış arşiv tahmini yok</h2>
            <p>
              Performans ekranı yalnızca maçtan önce arşivlenmiş ve daha sonra
              Kazandı, Kaybetti veya İade olarak sonuçlandırılmış tahminleri okur.
            </p>
            <p>
              Veri çalışması tahminleri maç başlamadan yayımlamalı, kesin skorlar
              geldikten sonra sonuçlandırmalıdır. Geçmiş maçlara sonradan tahmin
              üretilmez — sahte metrik gösterilmez.
            </p>
          </section>
        ) : (
          <>
            <section className={styles.auditKpiGrid} aria-label="Track record KPI">
              <article className={`${styles.kpiCard} ${styles.kpiBlue}`}>
                <div className={styles.kpiContent}>
                  <span>KICKOFF ÖNCESİ</span>
                  <strong>{kickoffRate}</strong>
                  <small>logged_before_kickoff · {track.rows} satır</small>
                </div>
              </article>
              <article className={`${styles.kpiCard} ${styles.kpiGreen}`}>
                <div className={styles.kpiContent}>
                  <span>İSABET</span>
                  <strong>{hitRate}</strong>
                  <small>
                    {track.scoreable} puanlanan · {track.voided} void
                  </small>
                </div>
              </article>
              <article className={`${styles.kpiCard} ${styles.kpiPurple}`}>
                <div className={styles.kpiContent}>
                  <span>CLV</span>
                  <strong>{clvRaw}</strong>
                  <small>raw · de-vig {clvDevig}</small>
                </div>
              </article>
              <article className={`${styles.kpiCard} ${styles.kpiYellow}`}>
                <div className={styles.kpiContent}>
                  <span>VALUE FLAGS</span>
                  <strong>{valueFlagsLabel}</strong>
                  <small>
                    live / replay · reversed {track.teamsReversed}
                  </small>
                </div>
              </article>
            </section>

            <div className={styles.infoBanners}>
              <aside className={styles.infoBanner}>
                <strong>Değişmez arşiv</strong>
                <span>
                  {uniqueMatches} sonuçlanmış maç · %20 ML / %80 Poisson · sahte
                  metrik yok
                </span>
              </aside>
              <aside className={styles.infoBanner}>
                <strong>Kalibrasyon farkı</strong>
                <span>
                  Ağırlıklı ±{weightedCalibrationGap.toFixed(1)} puan · fark 0’a
                  yakın olmalı
                </span>
              </aside>
            </div>

            <section className={styles.performanceGrid}>
              <article className={`${styles.panel} ${styles.marketPanel}`}>
                <div className={styles.compactPanelHeader}>
                  <div>
                    <div className={styles.panelTitle}>BAHİS TÜRÜNE GÖRE</div>
                    <small>Başarı, örneklem ve sonuç dağılımı</small>
                  </div>
                  <span>{summary.marketPerformance.length} PAZAR</span>
                </div>
                <div className={styles.performanceList}>
                  {summary.marketPerformance.map((market, index) => (
                    <div className={styles.performanceItem} key={market.marketKey}>
                      <span className={styles.marketRank}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className={styles.performanceMeta}>
                        <strong className={styles.wrapLabel}>
                          {formatMarketName(market.market)}
                        </strong>
                        <small className={styles.marketResults}>
                          <span className={styles.resultWon}>
                            {market.wonPredictions} kazandı
                          </span>
                          <span className={styles.resultLost}>
                            {market.lostPredictions} kaybetti
                          </span>
                          {market.voidPredictions > 0 ? (
                            <span>{market.voidPredictions} iade</span>
                          ) : null}
                        </small>
                      </div>
                      <div className={styles.marketAccuracy}>
                        <b
                          className={
                            market.accuracy >= 65
                              ? styles.good
                              : market.accuracy >= 50
                                ? styles.medium
                                : styles.poor
                          }
                        >
                          {formatPercentage(market.accuracy)}
                        </b>
                        <div className={styles.progressTrack} aria-hidden="true">
                          <span
                            className={styles.progressFill}
                            style={{
                              width: `${Math.min(100, Math.max(0, market.accuracy))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className={styles.performanceTotal}>
                    <div>
                      <strong>Tüm bahis türleri</strong>
                      <span>{summary.settledPredictions} sonuçlanmış seçim</span>
                    </div>
                    <b className={styles.successPill}>
                      {formatPercentage(summary.accuracy)}
                    </b>
                  </div>
                </div>
              </article>

              <article className={styles.panel}>
                <div className={styles.panelTitle}>GÜVEN SEVİYESİNE GÖRE</div>
                <div className={styles.confidenceList}>
                  <div className={styles.confidenceItem}>
                    <div className={styles.confidenceMeta}>
                      <strong>Yüksek güven</strong>
                      <small>{summary.highConfidencePredictions} seçim</small>
                    </div>
                    <b className={styles.good}>
                      {formatPercentage(summary.highConfidenceAccuracy)}
                    </b>
                    <div className={styles.confidenceBar}>
                      <span
                        style={{ width: `${summary.highConfidenceAccuracy}%` }}
                      />
                    </div>
                  </div>
                  <div className={styles.confidenceItem}>
                    <div className={styles.confidenceMeta}>
                      <strong>Orta güven</strong>
                      <small>{summary.mediumConfidencePredictions} seçim</small>
                    </div>
                    <b className={styles.medium}>
                      {formatPercentage(summary.mediumConfidenceAccuracy)}
                    </b>
                    <div className={styles.confidenceBar}>
                      <span
                        style={{ width: `${summary.mediumConfidenceAccuracy}%` }}
                      />
                    </div>
                  </div>
                  <div className={styles.confidenceItem}>
                    <div className={styles.confidenceMeta}>
                      <strong>Düşük güven</strong>
                      <small>{summary.lowConfidencePredictions} seçim</small>
                    </div>
                    <b className={styles.poor}>
                      {formatPercentage(summary.lowConfidenceAccuracy)}
                    </b>
                    <div className={styles.confidenceBar}>
                      <span
                        style={{ width: `${summary.lowConfidenceAccuracy}%` }}
                      />
                    </div>
                  </div>
                </div>
              </article>

              <article className={`${styles.panel} ${styles.bucketPanel}`}>
                <div className={styles.compactPanelHeader}>
                  <div>
                    <div className={styles.panelTitle}>OLASILIK KALİBRASYONU</div>
                    <small>Tahmin edilen oran ile gerçek başarı farkı</small>
                  </div>
                  <span>FARK ≈ 0</span>
                </div>
                <div className={styles.bucketTable}>
                  <div className={`${styles.bucketRow} ${styles.bucketHead}`}>
                    <span>Aralık</span>
                    <span>Adet</span>
                    <span>Model</span>
                    <span>Gerçek</span>
                    <span>Fark</span>
                  </div>
                  {summary.probabilityBuckets.map((bucket) => (
                    <div className={styles.bucketRow} key={bucket.label}>
                      <strong>{bucket.label}</strong>
                      <span>{bucket.settledPredictions}</span>
                      <span>{formatPercentage(bucket.averageValue)}</span>
                      <strong>
                        {bucket.settledPredictions > 0
                          ? formatPercentage(bucket.actualAccuracy)
                          : "—"}
                      </strong>
                      <span className={getCalibrationClass(bucket.calibrationGap)}>
                        {bucket.settledPredictions > 0
                          ? formatSignedPercentage(bucket.calibrationGap)
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            </section>

            <section className={`${styles.panel} ${styles.openDataPanel}`}>
              <div className={styles.compactPanelHeader}>
                <div>
                  <div className={styles.panelTitle}>OPEN-DATA AUDIT</div>
                  <small>
                    KPI özeti · kalibrasyon · lig özeti · favouritestrength
                  </small>
                </div>
                <span>{audit.baselines.matches} 1X2</span>
              </div>

              <div className={styles.openDataKpis}>
                <article>
                  <span>PICK HIT</span>
                  <strong>{formatRate(audit.baselines.modelPickHitRate)}</strong>
                  <small>
                    vs home {formatRate(audit.baselines.homePickHitRate)}
                    {audit.baselines.hitRateVsHomePp !== null
                      ? ` (${audit.baselines.hitRateVsHomePp >= 0 ? "+" : ""}${audit.baselines.hitRateVsHomePp.toFixed(1)} pp)`
                      : ""}
                  </small>
                </article>
                <article>
                  <span>BRIER</span>
                  <strong>{formatBrier(audit.baselines.modelBrier)}</strong>
                  <small>
                    uniform {audit.baselines.uniformBrier.toFixed(4)}
                    {audit.baselines.brierImprovementVsUniform !== null
                      ? ` · Δ ${audit.baselines.brierImprovementVsUniform >= 0 ? "+" : ""}${audit.baselines.brierImprovementVsUniform.toFixed(4)}`
                      : ""}
                  </small>
                </article>
                <article>
                  <span>RPS</span>
                  <strong>{formatBrier(audit.baselines.modelRps)}</strong>
                  <small>
                    uniform {audit.baselines.uniformRps.toFixed(4)}
                    {audit.baselines.rpsImprovementVsUniform !== null
                      ? ` · Δ ${audit.baselines.rpsImprovementVsUniform >= 0 ? "+" : ""}${audit.baselines.rpsImprovementVsUniform.toFixed(4)}`
                      : ""}
                  </small>
                </article>
                <article>
                  <span>PROB SUM REJECTS</span>
                  <strong>{audit.rejectedProbabilityRows}</strong>
                  <small>±0.01 ingest check</small>
                </article>
              </div>

              <div className={styles.openDataBlock}>
                <div className={styles.blockHeading}>
                  <strong>Kalibrasyon</strong>
                  <small>Pick olasılığı bin’lerinde predicted → observed</small>
                </div>
                {audit.pickCalibration.filter((bin) => bin.matches > 0).length ===
                0 ? (
                  <p className={styles.inlineEmpty}>
                    Kalibrasyon için yeterli 1X2 satırı yok.
                  </p>
                ) : (
                  <div className={styles.calibrationBars}>
                    {audit.pickCalibration
                      .filter((bin) => bin.matches > 0)
                      .map((bin) => {
                        const predicted = (bin.meanPredicted ?? 0) * 100;
                        const observed = (bin.observedHitRate ?? 0) * 100;
                        return (
                          <div className={styles.calibrationBarRow} key={bin.label}>
                            <div className={styles.calibrationBarMeta}>
                              <strong className={styles.wrapLabel}>{bin.label}</strong>
                              <small>{bin.matches} maç</small>
                            </div>
                            <div className={styles.calibrationBarTrack}>
                              <span
                                className={styles.calibrationPredicted}
                                style={{
                                  width: `${Math.min(100, Math.max(0, predicted))}%`,
                                }}
                              />
                              <span
                                className={styles.calibrationObserved}
                                style={{
                                  width: `${Math.min(100, Math.max(0, observed))}%`,
                                }}
                              />
                            </div>
                            <div className={styles.calibrationBarValues}>
                              <b>
                                {predicted.toFixed(1)}% → {observed.toFixed(1)}%
                              </b>
                              <small className={getCalibrationClass(bin.gapPp ?? 0)}>
                                {bin.gapPp === null
                                  ? "—"
                                  : `${bin.gapPp >= 0 ? "+" : ""}${bin.gapPp.toFixed(1)} pp`}
                              </small>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className={styles.openDataBlock}>
                <div className={styles.blockHeading}>
                  <strong>Lig özeti</strong>
                  <small>pick hit · home win · Brier · RPS</small>
                </div>
                {audit.leagueRollup.leagues.length === 0 ? (
                  <p className={styles.inlineEmpty}>Lig rollup verisi yok.</p>
                ) : (
                  <div className={styles.leagueTable}>
                    <div className={`${styles.leagueRow} ${styles.leagueHead}`}>
                      <span>Lig</span>
                      <span>Maç</span>
                      <span>Hit</span>
                      <span>Home</span>
                      <span>Brier</span>
                      <span>RPS</span>
                    </div>
                    {audit.leagueRollup.leagues.map((league) => (
                      <div className={styles.leagueRow} key={league.leagueKey}>
                        <strong
                          className={styles.wrapLabel}
                          title={league.leagueName}
                        >
                          {formatLeagueDisplayLabel(league.leagueName)}
                        </strong>
                        <span>{league.matches}</span>
                        <span>{formatRate(league.pickHitRate)}</span>
                        <span>{formatRate(league.homeWinRate)}</span>
                        <span>{formatBrier(league.brier)}</span>
                        <span>{formatBrier(league.rps)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.openDataBlock}>
                <div className={styles.blockHeading}>
                  <strong>Favourite strength</strong>
                  <small>max(p) dilimlerine göre Brier kalitesi</small>
                </div>
                {audit.favouriteBrier.filter((slice) => slice.matches > 0)
                  .length === 0 ? (
                  <p className={styles.inlineEmpty}>
                    Favouritestrength dilimi için veri yok.
                  </p>
                ) : (
                  <div className={styles.favouriteGrid}>
                    {audit.favouriteBrier
                      .filter((slice) => slice.matches > 0)
                      .map((slice) => (
                        <article key={slice.label}>
                          <strong className={styles.wrapLabel}>{slice.label}</strong>
                          <b>{formatBrier(slice.brier)}</b>
                          <small>
                            {slice.matches} maç · hit {formatRate(slice.pickHitRate)}
                          </small>
                        </article>
                      ))}
                  </div>
                )}
              </div>
            </section>

            <PredictionHistoryWorkspace
              predictions={predictions.map((prediction) => ({
                id: prediction.id,
                matchId: prediction.matchId,
                leagueName: formatLeagueDisplayLabel(prediction.leagueName),
                kickoffAt: prediction.kickoffAt.toISOString(),
                homeTeam: prediction.homeTeam,
                awayTeam: prediction.awayTeam,
                marketKey: prediction.marketKey,
                market: prediction.market,
                selection: prediction.selection,
                predictedProbability: prediction.predictedProbability,
                fairOdds: prediction.fairOdds,
                marketOdds: prediction.marketOdds,
                confidenceScore: prediction.confidenceScore,
                dataQualityScore: prediction.dataQualityScore,
                actualHomeScore: prediction.actualHomeScore,
                actualAwayScore: prediction.actualAwayScore,
                result: prediction.result,
                modelVersion: prediction.modelVersion,
                publishedAt: prediction.publishedAt.toISOString(),
              }))}
            />
          </>
        )}
      </main>
    </PageShell>
  );
}
