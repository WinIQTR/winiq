import Link from "next/link";

import type { SerializedLeagueSpecialCouponBoard } from "@/lib/league-special-coupons";

import styles from "./league-special-coupon-board.module.css";

type LeagueSpecialCouponBoardProps = {
  board: SerializedLeagueSpecialCouponBoard;
  surface: "member" | "admin";
  selectedLeagueApiId: number | null;
  basePath: string;
  matchHref: (matchId: number) => string;
  locale?: "tr" | "en";
};

const FLAG_BY_COUNTRY: Record<string, string> = {
  England: "🇬🇧",
  Spain: "🇪🇸",
  Türkiye: "🇹🇷",
  Turkey: "🇹🇷",
  Italy: "🇮🇹",
  France: "🇫🇷",
  Germany: "🇩🇪",
};

function formatKickoff(value: string, locale: "tr" | "en") {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "short",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Europe/Istanbul",
  }).format(new Date(value));
}

function formatWindow(start: string, end: string, locale: "tr" | "en") {
  const fmt = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Istanbul",
  });
  return `${fmt.format(new Date(start))} – ${fmt.format(new Date(end))}`;
}

function leagueQuery(basePath: string, leagueApiId: number | null) {
  const url = new URL(basePath, "https://winiq.local");
  if (leagueApiId == null) url.searchParams.delete("league");
  else url.searchParams.set("league", String(leagueApiId));
  return `${url.pathname}${url.search}`;
}

function countryFlag(country: string | null, shortName: string) {
  if (country && FLAG_BY_COUNTRY[country]) return FLAG_BY_COUNTRY[country];
  if (shortName === "UCL" || shortName === "UEL" || shortName === "UECL") return "🇪🇺";
  return "⚽";
}

export function LeagueSpecialCouponBoardView({
  board,
  surface,
  selectedLeagueApiId,
  basePath,
  matchHref,
  locale = "tr",
}: LeagueSpecialCouponBoardProps) {
  const tr = locale === "tr";
  const visible =
    selectedLeagueApiId == null
      ? board.coupons
      : board.coupons.filter(
          (coupon) => coupon.leagueApiId === selectedLeagueApiId,
        );
  const emptyVisible =
    selectedLeagueApiId == null
      ? board.emptyLeagues
      : board.emptyLeagues.filter(
          (row) => row.leagueApiId === selectedLeagueApiId,
        );

  const leagueChips = [
    {
      id: null as number | null,
      label: tr ? "Tüm ligler" : "All leagues",
      count: board.coupons.length,
    },
    ...board.coupons.map((coupon) => ({
      id: coupon.leagueApiId,
      label: coupon.leagueShortName,
      count: coupon.legs.length,
    })),
    ...board.emptyLeagues
      .filter(
        (row) =>
          !board.coupons.some((coupon) => coupon.leagueApiId === row.leagueApiId),
      )
      .map((row) => ({
        id: row.leagueApiId,
        label: row.leagueShortName,
        count: 0,
      })),
  ];

  return (
    <section className={styles.board}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>
          {surface === "member" ? "SPECIAL COUPON" : "LİG KUPON ÖNERİLERİ"}
        </p>
        <h2>
          {tr
            ? "Her lig için en güvenilir 2’li kupon"
            : "Most trusted 2-leg coupon per league"}
        </h2>
        <p className={styles.lead}>
          {tr
            ? "Yalnız seçilen ligin bu haftaki maçlarından, trust skoruna göre en yüksek %’li seçimler. Rastgele değil; min oran 1.24; bir maçtan tek seçim."
            : "Only this week’s matches from the selected league — highest trust %, not random. Min odds 1.24; one pick per match."}
        </p>
        <div className={styles.metaRow}>
          <span className={styles.metaPill}>
            <span aria-hidden="true">📅</span>
            {tr ? "Dönem" : "Window"}:{" "}
            <b>{formatWindow(board.windowStart, board.windowEnd, locale)}</b>
          </span>
          <span className={styles.metaPill}>
            <span aria-hidden="true">⧉</span>
            {tr ? "Hazır kupon" : "Ready coupons"}: <b>{board.coupons.length}</b>
          </span>
          <span className={styles.warnBanner} role="note">
            <span aria-hidden="true">⚠</span>
            {tr
              ? "Model verilerine dayalı bilgilendirme; kesin sonuç garantisi değildir"
              : "Model-based guidance only; not a guarantee of results"}
          </span>
        </div>
      </header>

      <nav className={styles.filters} aria-label={tr ? "Lig filtresi" : "League filter"}>
        {leagueChips.map((chip) => {
          const active = selectedLeagueApiId === chip.id;
          return (
            <Link
              key={chip.id ?? "all"}
              className={active ? styles.chipActive : styles.chip}
              href={leagueQuery(basePath, chip.id)}
            >
              {chip.label}
              <span>{chip.count}</span>
            </Link>
          );
        })}
      </nav>

      {visible.length === 0 ? (
        <div className={styles.empty}>
          {tr
            ? "Seçilen lig için bu hafta yeterince güvenilir kupon adayı yok."
            : "No trusted coupon candidates for this league this week."}
        </div>
      ) : (
        <div className={styles.grid}>
          {visible.map((coupon) => (
            <article className={styles.card} key={coupon.leagueApiId}>
              <div className={styles.cardHead}>
                <div className={styles.leagueTitle}>
                  <strong>
                    <span aria-hidden="true">
                      {countryFlag(coupon.country, coupon.leagueShortName)}
                    </span>{" "}
                    {coupon.leagueName}
                    {coupon.country ? ` · ${coupon.country}` : ""}
                  </strong>
                  <span>
                    {coupon.legs.length} {tr ? "maç" : "matches"} ·{" "}
                    {coupon.leagueShortName}
                  </span>
                </div>
                <div className={styles.stats}>
                  <div className={styles.stat}>
                    <small>{tr ? "Ort. güven" : "Avg trust"}</small>
                    <b>{coupon.averageTrustScore.toFixed(1)}</b>
                  </div>
                  <div className={styles.stat}>
                    <small>{tr ? "Ort. olasılık" : "Avg prob."}</small>
                    <b>%{coupon.averageProbability.toFixed(1)}</b>
                  </div>
                  <div className={styles.stat}>
                    <small>{tr ? "Birleşik model" : "Combined"}</small>
                    <b>%{coupon.combinedModelProbability.toFixed(1)}</b>
                  </div>
                  <div className={styles.stat}>
                    <small>{tr ? "Model oran" : "Model odds"}</small>
                    <b>
                      {coupon.combinedFairOdds == null
                        ? "—"
                        : coupon.combinedFairOdds.toFixed(2)}
                    </b>
                  </div>
                </div>
              </div>

              <div className={styles.table}>
                <div className={`${styles.row} ${styles.head}`}>
                  <span>#</span>
                  <span>{tr ? "Maç ve tarih" : "Match & date"}</span>
                  <span>{tr ? "Model seçimi (piyasa)" : "Model pick (market)"}</span>
                  <span>{tr ? "Model olasılığı" : "Model probability"}</span>
                  <span>{tr ? "Güven %" : "Trust %"}</span>
                  <span>{tr ? "Oran" : "Odds"}</span>
                  <span>{tr ? "Analiz" : "Analysis"}</span>
                </div>
                {coupon.legs.map((leg, index) => (
                  <div
                    className={styles.row}
                    key={`${leg.matchId}-${leg.market}-${leg.selection}`}
                  >
                    <span className={styles.rank}>{index + 1}</span>
                    <div className={styles.match}>
                      <strong>
                        {leg.homeTeam} vs {leg.awayTeam}
                      </strong>
                      <span>{formatKickoff(leg.kickoffAt, locale)}</span>
                    </div>
                    <span className={styles.pickBadge}>
                      <span aria-hidden="true">⚽</span>
                      {leg.market} · {leg.selectionLabel}
                    </span>
                    <b className={styles.prob}>%{leg.probability.toFixed(1)}</b>
                    <b className={styles.trust}>{leg.trustScore.toFixed(1)}</b>
                    <b className={styles.odds}>
                      {leg.fairOdds == null ? "—" : leg.fairOdds.toFixed(2)}
                    </b>
                    <Link className={styles.analysis} href={matchHref(leg.matchId)}>
                      <span aria-hidden="true">👁</span>
                      {tr ? "Maç analizini gör" : "View match analysis"}
                    </Link>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      {emptyVisible.length > 0 ? (
        <div className={styles.emptyList}>
          {emptyVisible.map((row) => (
            <div className={styles.emptyRow} key={row.leagueApiId}>
              <strong>
                {row.leagueName} ({row.leagueShortName})
              </strong>
              <span>{row.reason}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
