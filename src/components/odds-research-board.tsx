import Link from "next/link";

import { OddsResearchBoardTable } from "./odds-research-board-table";
import { OddsResearchDontMissStack } from "./odds-research-dont-miss";
import styles from "./odds-research-board.module.css";

import { PREFERRED_BOOKMAKER_NAMES } from "@/modules/bookmaker-odds-engine";
import {
  pickDontMissHighlights,
  resolveDontMissThresholdPct,
  type OddsResearchBoard,
} from "@/modules/odds-research";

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

function IconCalendar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 3v4M16 3v4M3 10h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconPeople() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.5 19c.8-3 2.8-4.5 5.5-4.5S13.7 16 14.5 19"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="17" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M15.2 14.5c1.7.3 3.1 1.4 3.8 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconPercent() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="7.5" cy="7.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="16.5" cy="16.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconLayers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m12 4 8 4.5-8 4.5-8-4.5L12 4Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="m4 12.5 8 4.5 8-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m4 16.5 8 4.5 8-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconReset() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 12a8 8 0 1 1-2.3-5.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M20 5v5h-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconNote() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 3.8h7.2L19 8.6V20.2a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.8a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M14 3.8V8.6h4.8M8.5 12.5h7M8.5 16h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconDownload() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m8 10 4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 11v5M12 8h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconBars() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 19V11M12 19V5M19 19v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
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
  const scopeLabel =
    scopeValue === "past" ? "Geçmiş" : scopeValue === "all" ? "Tümü" : "Gelecek (tümü)";
  const threshold = board.config.deviationLabelThresholdPct.toFixed(1);
  const dontMissThreshold = resolveDontMissThresholdPct(board.config);
  const dontMissHighlights = pickDontMissHighlights(board.rows, {
    thresholdPct: dontMissThreshold,
  });

  const archiveControls =
    !compact && (archiveAction || exportAction) ? (
      <section className={styles.selectionWatch} aria-label="Seçim izleme">
        <h2 className={styles.selectionWatchTitle}>Seçim İzleme</h2>
        <div className={styles.selectionWatchBody}>
          {archiveAction ? (
            <form method="post" action={archiveAction} className={styles.selectionWatchForm}>
              <input type="hidden" name="league" value={filters.leagueApiId ?? ""} />
              <input type="hidden" name="date" value={filters.date ?? ""} />
              <input type="hidden" name="team" value={filters.team ?? ""} />
              <input type="hidden" name="bookmaker" value={filters.bookmaker ?? ""} />
              <input type="hidden" name="market" value={filters.market ?? ""} />
              <input type="hidden" name="scope" value={scopeValue} />
              <label className={styles.selectionWatchNote}>
                Arşiv Notu
                <span className={styles.selectionWatchNoteRow}>
                  <input
                    type="text"
                    name="note"
                    placeholder="İsteğe bağlı not"
                    maxLength={160}
                  />
                  {exportAction ? (
                    <a className={styles.exportLink} href={exportAction}>
                      <IconDownload /> JSON İndir
                    </a>
                  ) : null}
                </span>
              </label>
              <button type="submit" className={styles.selectionWatchArchive}>
                <IconNote /> Arşivle
              </button>
            </form>
          ) : exportAction ? (
            <div className={styles.selectionWatchActions}>
              <a className={styles.exportLink} href={exportAction}>
                <IconDownload /> JSON İndir
              </a>
            </div>
          ) : null}
        </div>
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
                    <a
                      href={`${exportAction}${exportAction.includes("?") ? "&" : "?"}id=${encodeURIComponent(entry.id)}`}
                    >
                      İndir
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    ) : null;

  return (
    <div className={styles.wrap}>
      {archiveControls}

      <OddsResearchDontMissStack
        highlights={dontMissHighlights}
        thresholdPct={dontMissThreshold}
        matchHrefBase={matchHrefBase}
      />

      {!compact ? (
        <header className={styles.intro}>
          <h1>{title}</h1>
          <p>
            Aynı maç, pazar ve seçim için bahisçi oranlarını karşılaştırır; anlamlı oran sapması
            ve teorik arbitraj adaylarını işaretler. Tahmin modelinden bağımsızdır; kâr garantisi
            vermez.
          </p>
        </header>
      ) : null}

      {!compact ? (
        <div className={styles.summaryRow} aria-label="Özet">
          <div className={styles.summaryCard}>
            <span className={styles.summaryIcon}>
              <IconCalendar />
            </span>
            <div className={styles.summaryCopy}>
              <span>Son güncelleme</span>
              <strong>
                {formatTime(board.generatedAt)} ({TZ})
              </strong>
            </div>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.summaryIcon}>
              <IconPeople />
            </span>
            <div className={styles.summaryCopy}>
              <span>Minimum bahisçi</span>
              <strong>{board.config.minBookmakers}</strong>
            </div>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.summaryIcon}>
              <IconPercent />
            </span>
            <div className={styles.summaryCopy}>
              <span>Sapma eşiği</span>
              <strong>%{threshold}</strong>
            </div>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.summaryIcon}>
              <IconLayers />
            </span>
            <div className={styles.summaryCopy}>
              <span>Maç / Pazar</span>
              <strong>
                {matchCount} / {board.rows.length}
              </strong>
            </div>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.summaryIcon}>
              <IconClock />
            </span>
            <div className={styles.summaryCopy}>
              <span>Zaman filtresi</span>
              <strong>{scopeLabel}</strong>
            </div>
          </div>
        </div>
      ) : null}

      {!compact ? (
        <div className={styles.legend} role="note">
          <span className={styles.legendTitle}>
            <IconInfo /> Kısa açıklama
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.legendDotSapma}`} />
            <strong>Oran sapması</strong>
            <span>— piyasa medyanından anlamlı fark (ör. ≥ %{threshold}).</span>
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.legendDotArb}`} />
            <strong>Teorik arbitraj adayı</strong>
            <span>— farklı bahisçilerde teorik risksiz fırsat.</span>
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.legendDotDontMiss}`} />
            <strong>Kaçırma</strong>
            <span>
              — ciddi oran sapması (ör. ≥ %{dontMissThreshold.toFixed(0)}); üstte turuncu kartlar.
            </span>
          </span>
          <span className={styles.legendNote}>
            Not: Kâr garantisi vermez. Tutma olasılığı piyasa / implied’dır; model tahmini değildir.
          </span>
        </div>
      ) : null}

      {!compact ? (
        <div className={styles.bookmakersNote} role="note">
          <strong>Kontrol edilen bahisçiler</strong>
          <p>
            Oran karşılaştırması yalnızca şu kaynaklardan yapılır (API-Football
            tercih listesi; diğer bahisçiler alınmaz):{" "}
            {PREFERRED_BOOKMAKER_NAMES.join(", ")}.
          </p>
        </div>
      ) : null}

      {!compact ? (
        <section className={styles.filtersPanel} aria-label="Filtreler">
          <h2 className={styles.filtersHeading}>Filtreler</h2>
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
            <div className={styles.actions} style={{ gridColumn: "1 / -1" }}>
              <button type="submit" className={styles.primaryBtn}>
                <IconSearch /> Sonuçları göster
              </button>
              <Link href={filterAction} className={styles.secondaryBtn}>
                <IconReset /> Sıfırla
              </Link>
            </div>
          </form>
        </section>
      ) : null}

      {emptyMessage ? <div className={styles.empty}>{emptyMessage}</div> : null}

      {!compact && board.rows.length ? (
        <h2 className={styles.resultsHeading}>
          <IconBars /> Sonuçlar
        </h2>
      ) : null}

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
