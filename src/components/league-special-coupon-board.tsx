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
  if (leagueApiId == null) return basePath;
  const join = basePath.includes("?") ? "&" : "?";
  return `${basePath}${join}league=${leagueApiId}`;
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
        (row) => !board.coupons.some((coupon) => coupon.leagueApiId === row.leagueApiId),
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
            ? "Her lig için en güvenilir 3–4’lü kupon"
            : "Most trusted 3–4 leg coupon per league"}
        </h2>
        <p className={styles.lead}>
          {tr
            ? "Yalnız seçilen ligin bu haftaki maçlarından, modelin en çok güvendiği bahis türleri. Bir maçtan tek seçim; maksimum 4 maç."
            : "Only this week’s matches from the selected league — the model’s most trusted markets. One pick per match; max 4 legs."}
        </p>
        <div className={styles.meta}>
          <span>
            {tr ? "Dönem" : "Window"}:{" "}
            {formatWindow(board.windowStart, board.windowEnd, locale)}
          </span>
          <span>
            {tr ? "Hazır kupon" : "Ready coupons"}: {board.coupons.length}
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

              <div className={styles.legs}>
                {coupon.legs.map((leg, index) => (
                  <div className={styles.leg} key={`${leg.matchId}-${leg.market}`}>
                    <span className={styles.rank}>{index + 1}</span>
                    <div className={styles.match}>
                      <strong>
                        {leg.homeTeam} vs {leg.awayTeam}
                      </strong>
                      <span>{formatKickoff(leg.kickoffAt, locale)}</span>
                      <Link href={matchHref(leg.matchId)}>
                        {tr ? "Maç analizi →" : "Match analysis →"}
                      </Link>
                    </div>
                    <div className={styles.pick}>
                      <span className={styles.pickBadge}>
                        {leg.market} · {leg.selectionLabel}
                      </span>
                      <div className={styles.pickMeta}>
                        <span>
                          {tr ? "Model" : "Model"}{" "}
                          <b>%{leg.probability.toFixed(1)}</b>
                        </span>
                        <span>
                          {tr ? "Güven skoru" : "Trust"}{" "}
                          <b>{leg.trustScore.toFixed(1)}</b>
                        </span>
                        <span>
                          {tr ? "Oran" : "Odds"}{" "}
                          <b>
                            {leg.fairOdds == null ? "—" : leg.fairOdds.toFixed(2)}
                          </b>
                        </span>
                      </div>
                    </div>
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
