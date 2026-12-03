import Link from "next/link";

import { OddsResearchBoardTable } from "./odds-research-board-table";
import styles from "./odds-research-board.module.css";

import type { OddsResearchBoard } from "@/modules/odds-research";

const TZ = "Europe/Istanbul";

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

export type OddsResearchBoardViewProps = {
  board: OddsResearchBoard;
  title?: string;
  /** Prefix for match links, e.g. `/member/matches`. */
  matchHrefBase?: string;
  filterAction: string;
  archiveAction?: string;
  exportAction?: string;
  filters: {
    leagueApiId?: string;
    date?: string;
    team?: string;
    bookmaker?: string;
    market?: string;
    scope?: string;
  };
  leagueOptions: Array<{ apiId: number; name: string }>;
  marketOptions: Array<{ key: string; name: string }>;
  emptyMessage?: string | null;
  compact?: boolean;
  archiveSummaries?: Array<{
    id: string;
    archivedAt: string;
    note: string | null;
    rowCount: number;
  }>;
  archiveFlash?: string | null;
};

export function OddsResearchBoardView({
  board,
  title = "Oran Araştırması",
  matchHrefBase,
  filterAction,
  archiveAction,
  exportAction,
  filters,
  leagueOptions,
  marketOptions,
  emptyMessage,
  compact = false,
  archiveSummaries = [],
  archiveFlash = null,
}: OddsResearchBoardViewProps) {
  const matchCount = new Set(board.rows.map((row) => row.matchId)).size;
  const scopeValue = filters.scope === "past" || filters.scope === "all" ? filters.scope : "future";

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
        <span>
          Maç: {matchCount} · Satır: {board.rows.length}
        </span>
        <span>
          Zaman:{" "}
          {scopeValue === "past"
            ? "Geçmiş"
            : scopeValue === "all"
              ? "Tümü"
              : "Gelecek (tümü)"}
        </span>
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
            Zaman
            <select name="scope" defaultValue={scopeValue}>
              <option value="future">Gelecek (tümü)</option>
              <option value="past">Geçmiş</option>
              <option value="all">Tümü</option>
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

      {!compact && (archiveAction || exportAction) ? (
        <div className={styles.archiveBar}>
          {archiveAction ? (
            <form method="post" action={archiveAction} className={styles.archiveForm}>
              <input type="hidden" name="league" value={filters.leagueApiId ?? ""} />
              <input type="hidden" name="date" value={filters.date ?? ""} />
              <input type="hidden" name="team" value={filters.team ?? ""} />
              <input type="hidden" name="bookmaker" value={filters.bookmaker ?? ""} />
              <input type="hidden" name="market" value={filters.market ?? ""} />
              <input type="hidden" name="scope" value={scopeValue} />
              <label>
                Arşiv notu
                <input
                  type="text"
                  name="note"
                  placeholder="İsteğe bağlı not"
                  maxLength={160}
                />
              </label>
              <button type="submit">Sonuçları arşivle</button>
            </form>
          ) : null}
          {exportAction ? (
            <a className={styles.exportLink} href={exportAction}>
              JSON indir
            </a>
          ) : null}
          {archiveFlash ? <p className={styles.archiveFlash}>{archiveFlash}</p> : null}
          {archiveSummaries.length ? (
            <div className={styles.archiveList}>
              <strong>Son arşivler</strong>
              <ul>
                {archiveSummaries.map((entry) => (
                  <li key={entry.id}>
                    <span>
                      {formatTime(new Date(entry.archivedAt))} · {entry.rowCount} satır
                      {entry.note ? ` · ${entry.note}` : ""}
                    </span>
                    {exportAction ? (
                      <a href={`${exportAction}${exportAction.includes("?") ? "&" : "?"}id=${encodeURIComponent(entry.id)}`}>
                        İndir
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {emptyMessage ? <div className={styles.empty}>{emptyMessage}</div> : null}

      <OddsResearchBoardTable rows={board.rows} matchHrefBase={matchHrefBase} />

      <p className={styles.disclosure}>
        Teorik arbitraj adayıdır. Limitler, oran değişimleri, hesap kısıtları, komisyon ve
        uygulanabilirlik garanti edilmez. Yatırım, kupon veya bahis yerleştirme yapılmaz.
        Ham 1/oran gerçek olasılık değildir; çok sonuçlu pazarlarda marj normalizasyonu
        kullanılır. Sıralama: en yüksek |% fark| / oran sapması önce. Varsayılan zaman:
        tüm gelecek maçlar.
      </p>
    </div>
  );
}
