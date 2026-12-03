import Link from "next/link";

import styles from "./odds-research-board.module.css";

import type { OddsResearchBoard, OddsResearchRow } from "@/modules/odds-research";

const TZ = "Europe/Istanbul";

function formatKickoff(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatOdds(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

function formatPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function formatTime(date: Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusBadge(row: OddsResearchRow) {
  if (row.status === "stale") {
    return <span className={`${styles.badge} ${styles.badgeStale}`}>Güncel değil</span>;
  }
  if (row.status === "insufficient") {
    return (
      <span className={`${styles.badge} ${styles.badgeInsufficient}`}>
        Yetersiz kaynak
      </span>
    );
  }
  if (row.status === "missing" || row.status === "no_coverage") {
    return (
      <span className={`${styles.badge} ${styles.badgeInsufficient}`}>
        Kapsam yok
      </span>
    );
  }
  return null;
}

export type OddsResearchBoardViewProps = {
  board: OddsResearchBoard;
  title?: string;
  matchHref?: (matchId: number) => string;
  filterAction: string;
  filters: {
    leagueApiId?: string;
    date?: string;
    team?: string;
    bookmaker?: string;
    market?: string;
  };
  leagueOptions: Array<{ apiId: number; name: string }>;
  marketOptions: Array<{ key: string; name: string }>;
  emptyMessage?: string | null;
  compact?: boolean;
};

export function OddsResearchBoardView({
  board,
  title = "Oran Araştırması",
  matchHref,
  filterAction,
  filters,
  leagueOptions,
  marketOptions,
  emptyMessage,
  compact = false,
}: OddsResearchBoardViewProps) {
  return (
    <div className={styles.wrap}>
      {!compact ? (
        <header className={styles.intro}>
          <h1>{title}</h1>
          <p>
            Aynı maç / pazar / seçim / line üzerinde bahisçi oranlarını karşılaştırır.
            Sinyaller: <strong>oran sapması</strong> (leave-one-out medyan) ve{" "}
            <strong>teorik arbitraj adayı</strong>. Tahmin modelinden bağımsızdır; garanti
            kazanç veya hatalı oran ifadesi kullanılmaz.
          </p>
        </header>
      ) : null}

      <div className={styles.meta}>
        <span>
          Üretilme: {formatTime(board.generatedAt)} (Europe/Istanbul)
        </span>
        <span>Min. bahisçi: {board.config.minBookmakers}</span>
        <span>
          Sapma eşiği: %{board.config.deviationLabelThresholdPct.toFixed(1)}
        </span>
        <span>Satır: {board.rows.length}</span>
      </div>

      {!compact ? (
        <form className={styles.filters} method="get" action={filterAction}>
          <label>
            Lig
            <select name="league" defaultValue={filters.leagueApiId ?? ""}>
              <option value="">Tümü</option>
              {leagueOptions.map((league) => (
                <option key={league.apiId} value={String(league.apiId)}>
                  {league.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tarih
            <input type="date" name="date" defaultValue={filters.date ?? ""} />
          </label>
          <label>
            Takım
            <input
              type="search"
              name="team"
              placeholder="Takım ara"
              defaultValue={filters.team ?? ""}
            />
          </label>
          <label>
            Bahisçi
            <input
              type="search"
              name="bookmaker"
              placeholder="Bahisçi ara"
              defaultValue={filters.bookmaker ?? ""}
            />
          </label>
          <label>
            Pazar
            <select name="market" defaultValue={filters.market ?? ""}>
              <option value="">Tümü</option>
              {marketOptions.map((market) => (
                <option key={market.key} value={market.key}>
                  {market.name}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.actions}>
            <button type="submit">Filtrele</button>
            <Link href={filterAction}>Temizle</Link>
          </div>
        </form>
      ) : null}

      {emptyMessage ? <div className={styles.empty}>{emptyMessage}</div> : null}

      {board.rows.length ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Maç</th>
                <th>Pazar / Seçim</th>
                <th>En iyi</th>
                <th>Medyan</th>
                <th>% fark</th>
                <th>Kaynak</th>
                <th>Sinyal</th>
                <th>Hareket</th>
                <th>Güncelleme</th>
              </tr>
            </thead>
            <tbody>
              {board.rows.map((row) => {
                const href = matchHref?.(row.matchId);
                const sapma =
                  row.oranSapmasi?.isOranSapmasi && row.status === "ok"
                    ? row.oranSapmasi
                    : null;
                const arb =
                  row.teorikArbitraj?.present && row.status === "ok"
                    ? row.teorikArbitraj
                    : null;

                return (
                  <tr
                    key={`${row.matchId}|${row.marketKey}|${row.selectionKey}|${row.line ?? "n"}`}
                  >
                    <td>
                      <div className={styles.match}>
                        {href ? (
                          <Link href={href}>
                            <strong>
                              {row.homeTeam} – {row.awayTeam}
                            </strong>
                          </Link>
                        ) : (
                          <strong>
                            {row.homeTeam} – {row.awayTeam}
                          </strong>
                        )}
                        <span>
                          {row.leagueName} · {formatKickoff(row.kickoffAt)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className={styles.match}>
                        <strong>{row.marketName}</strong>
                        <span>
                          {row.selectionName}
                          {row.line != null ? ` (${row.line})` : ""}
                        </span>
                      </div>
                    </td>
                    <td className={styles.nums}>
                      {formatOdds(row.bestOdds)}
                      <div>
                        <span className={styles.match}>
                          <span>{row.bestBookmakerName ?? "—"}</span>
                        </span>
                      </div>
                    </td>
                    <td className={styles.nums}>{formatOdds(row.marketMedian)}</td>
                    <td className={styles.nums}>{formatPct(row.bestVsMedianPct)}</td>
                    <td className={styles.nums}>{row.bookmakerCount}</td>
                    <td>
                      <div className={styles.match}>
                        {statusBadge(row)}
                        {row.statusMessage ? <span>{row.statusMessage}</span> : null}
                        {sapma ? (
                          <span className={`${styles.badge} ${styles.badgeSapma}`}>
                            oran sapması {formatPct(sapma.deviationPct)} ·{" "}
                            {sapma.subjectBookmakerName}
                          </span>
                        ) : null}
                        {arb ? (
                          <span className={`${styles.badge} ${styles.badgeArb}`}>
                            teorik arbitraj adayı (Σ={arb.impliedTotal.toFixed(4)})
                          </span>
                        ) : null}
                        {arb?.legs?.length ? (
                          <span>
                            {arb.legs
                              .map(
                                (leg) =>
                                  `${leg.selectionName} ${leg.decimalOdds.toFixed(2)} @ ${leg.bookmakerName}`,
                              )
                              .join(" · ")}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className={styles.nums}>
                      {row.movement.open && row.movement.last
                        ? `${formatOdds(row.movement.open.decimalOdds)} → ${formatOdds(row.movement.last.decimalOdds)} (${formatPct(row.movement.changePctOpenToLast)})`
                        : "—"}
                    </td>
                    <td>
                      <div className={styles.match}>
                        <span className={styles.nums}>{formatTime(row.lastUpdateAt)}</span>
                        {row.freshness ? <span>{row.freshness.label}</span> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className={styles.disclosure}>
        Teorik arbitraj adayıdır. Limitler, oran değişimleri, hesap kısıtları, komisyon ve
        uygulanabilirlik garanti edilmez. Yatırım, kupon veya bahis yerleştirme yapılmaz.
        Ham 1/oran gerçek olasılık değildir; çok sonuçlu pazarlarda marj normalizasyonu
        kullanılır.
      </p>
    </div>
  );
}
