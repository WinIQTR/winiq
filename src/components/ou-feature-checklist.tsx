import type { OuFeatureChecklistReport, OuLineSignal } from "@/modules/ou-checklist";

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
    if (strength === "strong") return "güçlü";
    if (strength === "moderate") return "orta";
    if (strength === "slight") return "hafif";
    return "yok";
  }
  return strength;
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
      ? "O/U özellik kontrol listesi · 1.5–3.5"
      : "O/U feature checklist · 1.5–3.5");
  const resolvedDisclaimer =
    disclaimer ??
    (locale === "tr"
      ? "Model + Neon form gerçekleri — sahte veri veya API yakımı yok. Shortlist yalnızca uygun çizgiler."
      : "Model + Neon form facts — no fake data or API burn. Shortlist only eligible lines.");

  return (
    <section className={styles.root} aria-label={resolvedTitle}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow} data-no-translate>
            O/U CHECKLIST
          </p>
          <h3>{resolvedTitle}</h3>
          {report.expectedTotal != null ? (
            <p className={styles.meta}>
              λ≈{report.expectedTotal.toFixed(1)}
              {report.shortlist.length
                ? ` · ${locale === "tr" ? "shortlist" : "shortlist"} ${report.shortlist.length}`
                : ""}
            </p>
          ) : null}
        </div>
      </header>

      {report.shortlist.length ? (
        <ul className={styles.shortlist} aria-label={locale === "tr" ? "O/U shortlist" : "O/U shortlist"}>
          {report.shortlist.map((row) => (
            <li key={`sl-${row.line}-${row.side}`}>
              <strong>
                {sideLabel(row.side, locale)} {row.line.toFixed(1)}
              </strong>
              <span>
                %{row.probability.toFixed(0)} · {row.passCount}{" "}
                {locale === "tr" ? "geçiş" : "pass"} ·{" "}
                {strengthLabel(row.strength, locale)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          {locale === "tr"
            ? "Shortlist yok — çizgiler izleniyor."
            : "No shortlist — lines on watch."}
        </p>
      )}

      <div className={styles.lines}>
        {report.lines.map((row) => (
          <article
            key={`line-${row.line}`}
            className={styles.line}
            data-eligible={row.shortlistEligible ? "true" : undefined}
          >
            <header className={styles.lineHead}>
              <strong>
                {sideLabel(row.side, locale)} {row.line.toFixed(1)}
              </strong>
              <span className={styles.badge} data-tone={row.strength}>
                {row.strength === "unavailable"
                  ? locale === "tr"
                    ? "veri yok"
                    : "n/a"
                  : `%${row.probability.toFixed(0)}`}
              </span>
            </header>
            <ul className={styles.checks}>
              {row.checklist.map((item) => (
                <li key={item.key} data-status={item.status}>
                  <span className={styles.checkMark} aria-hidden>
                    {item.status === "pass"
                      ? "✓"
                      : item.status === "warn"
                        ? "~"
                        : item.status === "fail"
                          ? "×"
                          : "?"}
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
        ))}
      </div>

      <p className={styles.disclaimer}>{resolvedDisclaimer}</p>
    </section>
  );
}
