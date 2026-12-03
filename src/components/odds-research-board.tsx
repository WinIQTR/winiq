import Link from "next/link";

import { OddsResearchBoardTable } from "./odds-research-board-table";
import {
  formatAbsPct,
  formatHoldPct,
  highlightBestOddsLabel,
  highlightMarketLabel,
  IconClock,
  IconCoins,
  IconTarget,
  IconTrend,
  OddsResearchDontMissStack,
} from "./odds-research-dont-miss";
import styles from "./odds-research-board.module.css";

import {
  pickDontMissHighlights,
  resolveDontMissThresholdPct,
  type DontMissHighlight,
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
      <path
        d="M20 5v5h-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
      <path
        d="M14 3.8V8.6h4.8M8.5 12.5h7M8.5 16h5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconDownload() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="m8 10 4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
      <path
        d="M5 19V11M12 19V5M19 19v-7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m7 10 5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconCalendar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M8 3v4M16 3v4M3 10h18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function parseHoldFilter(raw: string | undefined): number | null {
  if (!raw || raw === "all") return null;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function filterHighlightsByHold(
  highlights: DontMissHighlight[],
  holdMaxPct: number | null,
): DontMissHighlight[] {
  if (holdMaxPct == null) return highlights;
  return highlights.filter(
    (item) =>
      item.tutmaOlasiligiPct != null && item.tutmaOlasiligiPct <= holdMaxPct,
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
    watch?: string;
    hold?: string;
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
  const scopeValue =
    filters.scope === "past" || filters.scope === "future"
      ? filters.scope
      : "all";
  const watchValue = filters.watch === "all" ? "all" : "kacirma";
  const holdValue = filters.hold && filters.hold !== "all" ? filters.hold : "all";
  const holdMaxPct = parseHoldFilter(holdValue);
  const dontMissThreshold = resolveDontMissThresholdPct(board.config);
  const allHighlights = pickDontMissHighlights(board.rows, {
    thresholdPct: dontMissThreshold,
  });
  const dontMissHighlights =
    watchValue === "kacirma"
      ? filterHighlightsByHold(allHighlights, holdMaxPct)
      : [];
  const featured =
    watchValue === "kacirma"
      ? (dontMissHighlights[0] ?? null)
      : (allHighlights[0] ?? null);
  const featuredMarket = featured
    ? highlightMarketLabel(featured).split(" – ")[0] ?? featured.row.marketName
    : "—";
  const featuredBest = featured ? highlightBestOddsLabel(featured) : "—";
  const featuredDiff = featured ? formatAbsPct(featured.deviationAbsPct) : "—";
  const featuredHold = featured ? formatHoldPct(featured.tutmaOlasiligiPct) : "—";
  const dateRangeValue = filters.date
    ? "date"
    : scopeValue === "all"
      ? "all"
      : scopeValue === "past"
        ? "past"
        : "future";

  return (
    <div className={styles.wrap}>
      {!compact ? (
        <section className={styles.metricBar} aria-label="Özet metrikler">
          <div className={styles.metricItem}>
            <span className={styles.metricIcon}>
              <IconTarget />
            </span>
            <div className={styles.metricCopy}>
              <span>Pazar / Seçim</span>
              <strong>{featuredMarket}</strong>
            </div>
          </div>
          <div className={styles.metricItem}>
            <span className={styles.metricIcon}>
              <IconCoins />
            </span>
            <div className={styles.metricCopy}>
              <span>En İyi Oran (Bahisçi)</span>
              <strong>{featuredBest}</strong>
            </div>
          </div>
          <div className={`${styles.metricItem} ${styles.metricDiff}`}>
            <span className={styles.metricIcon}>
              <IconTrend />
            </span>
            <div className={styles.metricCopy}>
              <span>% Fark</span>
              <strong>{featuredDiff}</strong>
            </div>
          </div>
          <div className={styles.metricItem}>
            <span className={styles.metricIcon}>
              <IconClock />
            </span>
            <div className={styles.metricCopy}>
              <span>Tutma Olasılığı (Piyasa / Implied)</span>
              <strong>{featuredHold}</strong>
            </div>
          </div>
          <details className={styles.abbrevDetails}>
            <summary>
              <IconInfo /> Kısaltmalar <IconChevron />
            </summary>
            <div className={styles.abbrevBody}>
              <p>
                <strong>Kaçırma</strong> — ciddi oran sapması (≥ %
                {dontMissThreshold.toFixed(1)} |% fark|). Tahmin modeli değildir.
              </p>
              <p>
                <strong>Tutma olasılığı</strong> — piyasa / implied (bahisçi
                marjına göre normalize). Kâr garantisi yok.
              </p>
              <p>
                <strong>% Fark</strong> — en iyi oran ile pazar medyanı arasındaki
                sapma.
              </p>
            </div>
          </details>
        </section>
      ) : null}

      {!compact ? (
        <section className={styles.kacirmaFilters} aria-label="Kaçırma filtreleri">
          <form className={styles.kacirmaFilterForm} method="get" action={filterAction}>
            <label>
              Seçim İzleme
              <select name="watch" defaultValue={watchValue}>
                <option value="kacirma">Kaçırma</option>
                <option value="all">Tümü</option>
              </select>
            </label>
            <label>
              Ciddi Oran Sapması
              <select
                defaultValue={String(dontMissThreshold)}
                aria-label={`Ciddi oran sapması eşiği ≥ %${dontMissThreshold.toFixed(1)}`}
              >
                <option value={String(dontMissThreshold)}>
                  ≥ %{dontMissThreshold.toFixed(1)}
                </option>
              </select>
            </label>
            <label>
              Tutma Olasılığı (Piyasa / Implied)
              <select name="hold" defaultValue={holdValue}>
                <option value="all">Tümü</option>
                <option value="5">≤ %5</option>
                <option value="10">≤ %10</option>
                <option value="15">≤ %15</option>
              </select>
            </label>
            <label>
              Market / Seçim
              <select name="market" defaultValue={filters.market ?? ""}>
                <option value="">Tümü</option>
                {marketOptions.map((market) => (
                  <option key={market.key} value={market.key}>
                    {market.name}
                  </option>
                ))}
              </select>
            </label>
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
              Tarih Aralığı
              <span className={styles.dateRangeControl}>
                <IconCalendar />
                <select name="scope" defaultValue={dateRangeValue === "date" ? scopeValue : dateRangeValue}>
                  <option value="all">Tümü</option>
                  <option value="future">Gelecek</option>
                  <option value="past">Geçmiş</option>
                </select>
              </span>
            </label>
            <input type="hidden" name="date" value={filters.date ?? ""} />
            <input type="hidden" name="team" value={filters.team ?? ""} />
            <input type="hidden" name="bookmaker" value={filters.bookmaker ?? ""} />
            <div className={styles.kacirmaFilterActions}>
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

      {!compact && title ? (
        <header className={styles.introCompact}>
          <h1 className={styles.srOnly}>{title}</h1>
        </header>
      ) : null}

      <OddsResearchDontMissStack
        highlights={dontMissHighlights}
        matchHrefBase={matchHrefBase}
      />

      {emptyMessage ? <div className={styles.empty}>{emptyMessage}</div> : null}

      {!compact && board.rows.length ? (
        <h2 className={styles.resultsHeading}>
          <IconBars /> Sonuçlar
        </h2>
      ) : null}

      <OddsResearchBoardTable rows={board.rows} matchHrefBase={matchHrefBase} />

      {!compact && (archiveAction || exportAction) ? (
        <section className={styles.archiveSecondary} aria-label="Arşiv işlemleri">
          <div className={styles.archiveSecondaryRow}>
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
                <button type="submit">
                  <IconNote /> Arşivle
                </button>
              </form>
            ) : null}
            {exportAction ? (
              <a className={styles.exportLink} href={exportAction}>
                <IconDownload /> JSON İndir
              </a>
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
      ) : null}

      <p className={styles.disclosure}>
        Teorik arbitraj adayıdır. Limitler, oran değişimleri, hesap kısıtları, komisyon ve
        uygulanabilirlik garanti edilmez. Yatırım, kupon veya bahis yerleştirme yapılmaz.
        Ham 1/oran gerçek olasılık değildir; çok sonuçlu pazarlarda marj normalizasyonu
        kullanılır. Sıralama: gelecek/güncel önce, geçmiş alta; içinde en yüksek |% fark|
        / oran sapması. Varsayılan zaman: ~1 ay penceresi. Tutma olasılığı piyasa /
        implied’dır; tahmin modeli değildir.
      </p>
    </div>
  );
}
