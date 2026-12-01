import type {
  LeagueSpecialHistoryCoupon,
  LeagueSpecialHistorySummary,
} from "@/lib/league-special-coupon-history";
import type { CouponSettlement } from "@/lib/smart-coupon-performance";

import styles from "./league-special-coupon-history.module.css";

type LeagueSpecialCouponHistoryViewProps = {
  coupons: LeagueSpecialHistoryCoupon[];
  summary: LeagueSpecialHistorySummary;
  locale?: "tr" | "en";
  selectedLeagueApiId?: number | null;
};

const RESULT_LABEL: Record<
  CouponSettlement,
  { tr: string; en: string }
> = {
  PENDING: { tr: "Bekliyor", en: "Pending" },
  WON: { tr: "Tuttu", en: "Won" },
  LOST: { tr: "Tutmadı", en: "Lost" },
  VOID: { tr: "İade", en: "Void" },
};

function formatPublished(value: string, locale: "tr" | "en") {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Europe/Istanbul",
  }).format(new Date(value));
}

function formatScore(
  home: number | null,
  away: number | null,
): string {
  if (home == null || away == null) return "—";
  return `${home}-${away}`;
}

export function LeagueSpecialCouponHistoryView({
  coupons,
  summary,
  locale = "tr",
  selectedLeagueApiId = null,
}: LeagueSpecialCouponHistoryViewProps) {
  const tr = locale === "tr";
  const visible =
    selectedLeagueApiId == null
      ? coupons
      : coupons.filter((row) => row.leagueApiId === selectedLeagueApiId);
  const visibleSummary =
    selectedLeagueApiId == null
      ? summary
      : {
          total: visible.length,
          pending: visible.filter((row) => row.result === "PENDING").length,
          settled: visible.filter((row) => row.result !== "PENDING").length,
          won: visible.filter((row) => row.result === "WON").length,
          lost: visible.filter((row) => row.result === "LOST").length,
          voided: visible.filter((row) => row.result === "VOID").length,
          winRate: (() => {
            const won = visible.filter((row) => row.result === "WON").length;
            const lost = visible.filter((row) => row.result === "LOST").length;
            const decisive = won + lost;
            return decisive > 0
              ? Math.round((won / decisive) * 1000) / 10
              : null;
          })(),
          profitUnits:
            Math.round(
              visible.reduce((sum, row) => sum + (row.profitUnits ?? 0), 0) *
                100,
            ) / 100,
        };

  return (
    <section className={styles.history} aria-labelledby="league-special-history">
      <header className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>
            {tr ? "SONUÇ TAKİBİ" : "RESULT TRACKING"}
          </p>
          <h2 id="league-special-history">
            {tr ? "Geçmiş kupon" : "Past coupons"}
          </h2>
          <p className={styles.lead}>
            {tr
              ? "Yayımlanan lig special kuponlarının tutma başarısı. Bekleyen ve iadeler hariç gerçek isabet oranı."
              : "Hit rate for published league special coupons. Pending and voids excluded from the success rate."}
          </p>
        </div>
        <div className={styles.winRate}>
          <strong>
            {visibleSummary.winRate == null
              ? "—"
              : `%${visibleSummary.winRate.toFixed(1)}`}
          </strong>
          <span>{tr ? "TUTMA BAŞARISI" : "HIT RATE"}</span>
          <small>
            {tr
              ? "Bekleyen ve iadeler hariç"
              : "Excludes pending & voids"}
          </small>
        </div>
      </header>

      <div className={styles.metrics}>
        <article>
          <span>{tr ? "Toplam" : "Total"}</span>
          <strong>{visibleSummary.total}</strong>
        </article>
        <article>
          <span>{tr ? "Sonuçlanan" : "Settled"}</span>
          <strong>{visibleSummary.settled}</strong>
        </article>
        <article className={styles.won}>
          <span>{tr ? "Tuttu" : "Won"}</span>
          <strong>{visibleSummary.won}</strong>
        </article>
        <article className={styles.lost}>
          <span>{tr ? "Tutmadı" : "Lost"}</span>
          <strong>{visibleSummary.lost}</strong>
        </article>
        <article>
          <span>{tr ? "Bekliyor / İade" : "Pending / Void"}</span>
          <strong>
            {visibleSummary.pending} / {visibleSummary.voided}
          </strong>
        </article>
        <article>
          <span>{tr ? "Birim kâr" : "Unit profit"}</span>
          <strong>
            {visibleSummary.profitUnits > 0 ? "+" : ""}
            {visibleSummary.profitUnits.toFixed(2)}
          </strong>
        </article>
      </div>

      {visible.length === 0 ? (
        <div className={styles.empty}>
          <strong>
            {tr ? "Henüz geçmiş kupon yok" : "No past coupons yet"}
          </strong>
          <p>
            {tr
              ? "Bugünkü lig special kuponları yayımlanınca burada sonuçlarıyla birlikte birikir."
              : "Today’s league special coupons will accumulate here with their results after publishing."}
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {visible.map((coupon) => (
            <details
              className={`${styles.card} ${styles[`result${coupon.result}`]}`}
              key={coupon.id}
            >
              <summary>
                <div className={styles.when}>
                  <strong>{formatPublished(coupon.publishedAt, locale)}</strong>
                  <span>{coupon.leagueShortName}</span>
                </div>
                <div className={styles.title}>
                  <strong>
                    <em className={styles.horizonTag}>
                      {(coupon.horizon ?? "WEEKLY") === "DAILY"
                        ? tr
                          ? "Günlük"
                          : "Daily"
                        : tr
                          ? "Haftalık"
                          : "Weekly"}
                    </em>{" "}
                    {coupon.leagueName}
                  </strong>
                  <span>
                    {coupon.legs.length} {tr ? "maç" : "legs"} ·{" "}
                    {coupon.combinedFairOdds == null
                      ? "—"
                      : coupon.combinedFairOdds.toFixed(2)}
                  </span>
                </div>
                <div className={styles.model}>
                  <strong>
                    %{coupon.combinedModelProbability.toFixed(1)}
                  </strong>
                  <span>{tr ? "birleşik model" : "combined model"}</span>
                </div>
                <span className={styles.status}>
                  {RESULT_LABEL[coupon.result][locale]}
                </span>
                <b>{tr ? "Detay" : "Detail"}</b>
              </summary>
              <div className={styles.legs}>
                {coupon.legs.map((leg) => (
                  <div className={styles.leg} key={`${coupon.id}-${leg.matchId}-${leg.marketKey}`}>
                    <div>
                      <strong>
                        {leg.homeTeam} vs {leg.awayTeam}
                      </strong>
                      <span>
                        {leg.market} · {leg.selectionLabel}
                      </span>
                    </div>
                    <div className={styles.legMeta}>
                      <span>%{leg.probability.toFixed(1)}</span>
                      <span>{formatScore(leg.actualHomeScore, leg.actualAwayScore)}</span>
                      <em className={styles[`leg${leg.result}`]}>
                        {RESULT_LABEL[leg.result][locale]}
                      </em>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
