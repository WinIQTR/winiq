import type {
  OuChecklistItemStatus,
  OuFeatureChecklistReport,
  OuLineSignal,
} from "@/modules/ou-checklist";

import styles from "./ou-feature-checklist.module.css";

function sideLabel(side: OuLineSignal["side"], locale: "tr" | "en"): string {
  if (locale === "tr") return side === "over" ? "Üst" : "Alt";
  return side === "over" ? "Over" : "Under";
}

function strengthLabel(
  strength: OuLineSignal["strength"],
  locale: "tr" | "en",
): string {
  if (locale === "tr") {
    if (strength === "strong") return "Güçlü";
    if (strength === "moderate") return "Orta";
    if (strength === "slight") return "Kararsız";
    return "Veri yok";
  }
  if (strength === "strong") return "Strong";
  if (strength === "moderate") return "Moderate";
  if (strength === "slight") return "Uncertain";
  return "n/a";
}

function statusMark(status: OuChecklistItemStatus): string {
  if (status === "pass") return "✓";
  if (status === "warn") return "~";
  if (status === "fail") return "×";
  return "?";
}

function WinIqMark() {
  return (
    <div className={styles.brand} data-no-translate aria-hidden>
      <span className={styles.brandGlyph}>W</span>
      <span className={styles.brandText}>
        Win<em>IQ</em>
      </span>
    </div>
  );
}

export function OuFeatureChecklistCard({
  report,
  locale = "tr",
  title,
  disclaimer,
}: {
  report: OuFeatureChecklistReport;
  locale?: "tr" | "en";
  title?: string;
  disclaimer?: string;
}) {
  const hasAny = report.lines.some((row) => row.strength !== "unavailable");
  if (!hasAny) return null;

  const resolvedTitle =
    title ??
    (locale === "tr"
      ? "Gol çizgisi karşılaştırması"
      : "Goal line comparison");
  const resolvedSubtitle =
    locale === "tr"
      ? "Model ve Neon form gerçekleri — uydurma veri yok. Yüksek % kesin sonuç demek değildir."
      : "Model + Neon form facts — no invented data. A high % is not a guarantee.";
  const resolvedDisclaimer =
    disclaimer ??
    (locale === "tr"
      ? "Yalnızca model + Neon girdileri. Shortlist yalnızca uygun çizgileri listeler; bahis tavsiyesi değildir."
      : "Model + Neon inputs only. Shortlist lists eligible lines — not betting advice.");

  return (
    <section className={styles.root} aria-label={resolvedTitle}>
      <header className={styles.head}>
        <div className={styles.headLeft}>
          <WinIqMark />
          <div>
            <h3>{resolvedTitle}</h3>
            <p className={styles.subtitle}>{resolvedSubtitle}</p>
          </div>
        </div>
        <div className={styles.headBadges}>
          {report.expectedTotal != null ? (
            <span className={styles.pill} data-tone="lambda">
              λ≈{report.expectedTotal.toFixed(1)}
            </span>
          ) : null}
          <span className={styles.pill} data-tone="shortlist">
            {locale === "tr" ? "shortlist" : "shortlist"} N=
            {report.shortlist.length}
          </span>
        </div>
      </header>

      <aside className={styles.guide} aria-label={locale === "tr" ? "Nasıl okunur" : "How to read"}>
        <h4>{locale === "tr" ? "Nasıl okunur" : "How to read"}</h4>
        <ul>
          <li>
            <strong>λ ≈ …</strong>
            {locale === "tr"
              ? " — toplam beklenen gol ortalaması; kesin skor değil."
              : " — expected total goals average; not a exact score."}
          </li>
          <li>
            <strong>%…</strong>
            {locale === "tr"
              ? " — model olasılığı; yüksek ≠ kesin."
              : " — model probability; high ≠ certain."}
          </li>
          <li>
            <strong>
              {locale === "tr" ? "Güçlü / Orta / Kararsız" : "Strong / Moderate / Uncertain"}
            </strong>
            {locale === "tr"
              ? " — göstergelerin uyumu."
              : " — how aligned the checklist signals are."}
          </li>
          <li>
            <strong>✓ / ~ / ×</strong>
            {locale === "tr"
              ? " — destekliyor / kısmen / desteklemiyor."
              : " — supports / partial / against."}
          </li>
          <li>
            <strong>pp</strong>
            {locale === "tr"
              ? " — yüzde puan farkı."
              : " — percentage-point gap."}
          </li>
          <li>
            <strong>shortlist N</strong>
            {locale === "tr"
              ? " — öne çıkan seçenek sayısı."
              : " — count of highlighted options."}
          </li>
        </ul>
      </aside>

      <div className={styles.lines}>
        {report.lines.map((row) => {
          const unavailable = row.strength === "unavailable";
          const pct = unavailable ? 0 : Math.max(0, Math.min(100, row.probability));
          return (
            <article
              key={`line-${row.line}`}
              className={styles.line}
              data-eligible={row.shortlistEligible ? "true" : undefined}
              data-strength={row.strength}
            >
              <header className={styles.lineHead}>
                <strong>
                  {sideLabel(row.side, locale)} {row.line.toFixed(1)}
                </strong>
                <span className={styles.strength} data-tone={row.strength}>
                  {strengthLabel(row.strength, locale)}
                </span>
              </header>

              <div className={styles.probRow}>
                <span className={styles.probChip}>
                  {unavailable
                    ? locale === "tr"
                      ? "Model olasılığı yok"
                      : "No model probability"
                    : `%${row.probability.toFixed(0)} ${
                        locale === "tr" ? "Model olasılığı" : "Model probability"
                      }`}
                </span>
              </div>

              <div
                className={styles.barTrack}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pct)}
                aria-label={
                  locale === "tr" ? "Model olasılığı çubuğu" : "Model probability bar"
                }
              >
                <span
                  className={styles.barFill}
                  data-tone={row.strength}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <ul className={styles.checks}>
                {row.checklist.map((item) => (
                  <li key={item.key} data-status={item.status}>
                    <span className={styles.checkMark} aria-hidden>
                      {statusMark(item.status)}
                    </span>
                    <div>
                      <strong>
                        {locale === "tr" ? item.labelTr : item.labelEn}
                      </strong>
                      <span>{item.detailTr}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <footer className={styles.foot}>
        <p className={styles.legend}>
          <span data-status="pass">✓</span>{" "}
          {locale === "tr" ? "destekliyor" : "supports"}
          <span aria-hidden> · </span>
          <span data-status="warn">~</span>{" "}
          {locale === "tr" ? "kısmen" : "partial"}
          <span aria-hidden> · </span>
          <span data-status="fail">×</span>{" "}
          {locale === "tr" ? "desteklemiyor" : "against"}
        </p>
        <p className={styles.disclaimer}>{resolvedDisclaimer}</p>
      </footer>
    </section>
  );
}
