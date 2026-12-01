import Link from "next/link";

import type {
  LeagueSpecialHorizon,
  SerializedLeagueSpecialCouponBoard,
  SerializedLeagueSpecialCouponDualBoard,
} from "@/lib/league-special-coupons";

import styles from "./league-special-coupon-board.module.css";

type LeagueSpecialCouponBoardProps = {
  board: SerializedLeagueSpecialCouponDualBoard | SerializedLeagueSpecialCouponBoard;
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

function leagueQuery(
  basePath: string,
  leagueApiId: number | null,
  horizon?: LeagueSpecialHorizon | "ALL",
) {
  const url = new URL(basePath, "https://winiq.local");
  if (leagueApiId == null) url.searchParams.delete("league");
  else url.searchParams.set("league", String(leagueApiId));
  if (!horizon || horizon === "ALL") url.searchParams.delete("horizon");
  else url.searchParams.set("horizon", horizon);
  return `${url.pathname}${url.search}`;
}

function countryFlag(country: string | null, shortName: string) {
  if (country && FLAG_BY_COUNTRY[country]) return FLAG_BY_COUNTRY[country];
  if (shortName === "UCL" || shortName === "UEL" || shortName === "UECL") return "🇪🇺";
  return "⚽";
}

function horizonLabel(horizon: LeagueSpecialHorizon, tr: boolean) {
  return horizon === "DAILY"
    ? tr
      ? "Günlük"
      : "Daily"
    : tr
      ? "Haftalık"
      : "Weekly";
}

function isDualBoard(
  board: SerializedLeagueSpecialCouponDualBoard | SerializedLeagueSpecialCouponBoard,
): board is SerializedLeagueSpecialCouponDualBoard {
  return "daily" in board && "weekly" in board;
}

function CouponSection({
  board,
  selectedLeagueApiId,
  basePath,
  matchHref,
  locale,
  tr,
}: {
  board: SerializedLeagueSpecialCouponBoard;
  selectedLeagueApiId: number | null;
  basePath: string;
  matchHref: (matchId: number) => string;
  locale: "tr" | "en";
  tr: boolean;
}) {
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

  return (
    <section className={styles.horizonBlock} data-horizon={board.horizon}>
      <header className={styles.horizonHead}>
        <span
          className={
            board.horizon === "DAILY" ? styles.badgeDaily : styles.badgeWeekly
          }
        >
          {horizonLabel(board.horizon, tr)}
        </span>
        <div>
          <strong>
            {board.horizon === "DAILY"
              ? tr
                ? "Bugünün maçlarından 2’li kupon"
                : "2-leg coupon from today’s matches"
              : tr
                ? "Bu haftanın maçlarından 2’li kupon"
                : "2-leg coupon from this week’s matches"}
          </strong>
          <span>
            {tr ? "Dönem" : "Window"}:{" "}
            {formatWindow(board.windowStart, board.windowEnd, locale)} ·{" "}
            {board.coupons.length} {tr ? "kupon" : "coupons"}
          </span>
        </div>
      </header>

      {visible.length === 0 ? (
        <div className={styles.empty}>
          {tr
            ? board.horizon === "DAILY"
              ? "Bugün seçilen lig için yeterince güvenilir kupon adayı yok."
              : "Bu hafta seçilen lig için yeterince güvenilir kupon adayı yok."
            : "No trusted coupon candidates for this horizon."}
        </div>
      ) : (
        <div className={styles.grid}>
          {visible.map((coupon) => (
            <article
              className={styles.card}
              key={`${coupon.horizon}-${coupon.leagueApiId}`}
            >
              <div className={styles.cardHead}>
                <div className={styles.leagueTitle}>
                  <div className={styles.titleRow}>
                    <span
                      className={
                        coupon.horizon === "DAILY"
                          ? styles.badgeDaily
                          : styles.badgeWeekly
                      }
                    >
                      {horizonLabel(coupon.horizon, tr)}
                    </span>
                    <strong>
                      <span aria-hidden="true">
                        {countryFlag(coupon.country, coupon.leagueShortName)}
                      </span>{" "}
                      {coupon.leagueName}
                      {coupon.country ? ` · ${coupon.country}` : ""}
                    </strong>
                  </div>
                  <span>
                    {coupon.legs.length} {tr ? "maç" : "matches"} ·{" "}
                    {coupon.leagueShortName}
                  </span>
                </div>
                <div className={styles.stats}>
                  <div className={styles.stat}>
                    <small>{tr ? "Ort. güven %" : "Avg trust %"}</small>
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
                    key={`${coupon.horizon}-${leg.matchId}-${leg.market}-${leg.selection}`}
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
            <div className={styles.emptyRow} key={`${board.horizon}-${row.leagueApiId}`}>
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

export function LeagueSpecialCouponBoardView({
  board,
  surface,
  selectedLeagueApiId,
  basePath,
  matchHref,
  locale = "tr",
}: LeagueSpecialCouponBoardProps) {
  const tr = locale === "tr";
  const dual = isDualBoard(board)
    ? board
    : {
        generatedAt: board.generatedAt,
        daily: board.horizon === "DAILY" ? board : { ...board, coupons: [], emptyLeagues: board.emptyLeagues, horizon: "DAILY" as const },
        weekly: board.horizon === "WEEKLY" ? board : { ...board, coupons: [], emptyLeagues: [], horizon: "WEEKLY" as const },
      };

  const allCoupons = [...dual.daily.coupons, ...dual.weekly.coupons];
  const leagueChips = [
    {
      id: null as number | null,
      label: tr ? "Tüm ligler" : "All leagues",
      count: allCoupons.length,
    },
    ...[...new Map(
      allCoupons.map((coupon) => [
        coupon.leagueApiId,
        {
          id: coupon.leagueApiId,
          label: coupon.leagueShortName,
          count: allCoupons.filter((row) => row.leagueApiId === coupon.leagueApiId)
            .length,
        },
      ]),
    ).values()],
  ];

  return (
    <section className={styles.board}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>
          {surface === "member" ? "SPECIAL COUPON" : "LİG KUPON ÖNERİLERİ"}
        </p>
        <h2>
          {tr
            ? "Günlük ve haftalık en güvenilir 2’li kuponlar"
            : "Daily and weekly most trusted 2-leg coupons"}
        </h2>
        <p className={styles.lead}>
          {tr
            ? "Her kuponun yanında Günlük veya Haftalık etiketi vardır. Seçimler trust % ile sıralanır; rastgele değildir; min oran 1.24."
            : "Each coupon is labeled Daily or Weekly. Picks are trust-ranked, not random; min odds 1.24."}
        </p>
        <div className={styles.metaRow}>
          <span className={styles.metaPill}>
            <span className={styles.badgeDaily}>{tr ? "Günlük" : "Daily"}</span>
            <b>{dual.daily.coupons.length}</b>
          </span>
          <span className={styles.metaPill}>
            <span className={styles.badgeWeekly}>{tr ? "Haftalık" : "Weekly"}</span>
            <b>{dual.weekly.coupons.length}</b>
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

      <CouponSection
        board={dual.daily}
        selectedLeagueApiId={selectedLeagueApiId}
        basePath={basePath}
        matchHref={matchHref}
        locale={locale}
        tr={tr}
      />
      <CouponSection
        board={dual.weekly}
        selectedLeagueApiId={selectedLeagueApiId}
        basePath={basePath}
        matchHref={matchHref}
        locale={locale}
        tr={tr}
      />
    </section>
  );
}
