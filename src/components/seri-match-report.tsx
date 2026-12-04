import type { SeriMatchReport } from "@/modules/seri-report";

import styles from "./seri-match-report.module.css";

function IconTarget() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

function IconModel() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M4 18V10M10 18V6M16 18v-7M20 18V8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconEdge() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M4 16l5-5 4 3 7-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M15 6h5v5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function IconRisk() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M12 4l9 16H3L12 4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 10v4.5M12 17.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M12 3l8 3.2v5.4c0 4.4-3.1 8.3-8 9.4-4.9-1.1-8-5-8-9.4V6.2L12 3z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconForm() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M5 19V9M12 19V5M19 19v-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="5" cy="7" r="1.6" fill="currentColor" />
      <circle cx="12" cy="3.5" r="1.6" fill="currentColor" />
      <circle cx="19" cy="10" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function SeriMatchReportCard({
  report,
  title = "Seri Notlar • maç raporu",
  disclaimer = "Yalnızca model / Neon gerçeklerinden üretilen kısa iskelet — LLM metni veya garanti değildir.",
}: {
  report: SeriMatchReport;
  title?: string;
  disclaimer?: string;
}) {
  if (!report.lines.length && !report.headline) return null;

  const headline =
    report.headline ||
    report.lines.find((line) => line.kind === "title")?.text ||
    "";
  const modelText =
    report.modelText ||
    report.lines.find((line) => line.kind === "model")?.text ||
    "";
  const edgeText =
    report.edgeText ||
    report.lines.find((line) => line.kind === "edge")?.text?.replace(/^Edge:\s*/i, "") ||
    "";
  const riskText =
    report.riskText ||
    report.lines.find((line) => line.kind === "risk")?.text?.replace(/^Risk:\s*/i, "") ||
    "";
  const formRows =
    report.formRows?.length > 0
      ? report.formRows
      : report.lines
          .filter((line) => line.kind === "note")
          .map((line) => ({
            teamLabel: "",
            teamRole: "h2h" as const,
            text: line.text,
          }));

  return (
    <section className={styles.root} aria-label={title}>
      <header className={styles.head}>
        <div className={styles.headCopy}>
          <p className={styles.eyebrow} data-no-translate>
            SERİ NOTLAR
          </p>
          <h3>{title}</h3>
        </div>
        <div className={styles.badges}>
          <span className={styles.badge} data-tone={report.direction} data-no-translate>
            {report.direction}
          </span>
          <span className={styles.badge} data-tone={report.edgeStatus} data-no-translate>
            {report.edgeStatus}
          </span>
        </div>
      </header>

      {headline ? (
        <div className={styles.highlight} role="status">
          <span className={styles.highlightIcon}>
            <IconTarget />
          </span>
          <p className={styles.highlightText}>{headline}</p>
        </div>
      ) : null}

      <div className={styles.grid}>
        <article className={styles.card}>
          <header className={styles.cardHead}>
            <span className={styles.cardIcon}>
              <IconModel />
            </span>
            <strong>MODEL</strong>
          </header>
          <p className={styles.cardBody}>{modelText}</p>
        </article>

        <article className={styles.card}>
          <header className={styles.cardHead}>
            <span className={styles.cardIcon}>
              <IconEdge />
            </span>
            <strong>EDGE</strong>
          </header>
          <p className={styles.cardBody}>{edgeText}</p>
        </article>

        <article className={styles.card}>
          <header className={styles.cardHead}>
            <span className={styles.cardIcon}>
              <IconRisk />
            </span>
            <strong>RİSK</strong>
          </header>
          <p className={styles.cardBody}>{riskText}</p>
        </article>

        <article className={styles.card}>
          <header className={styles.cardHead}>
            <span className={styles.cardIcon}>
              <IconForm />
            </span>
            <strong>TAKIM FORMU</strong>
          </header>
          {formRows.length ? (
            <ul className={styles.formList}>
              {formRows.map((row, index) => (
                <li key={`${row.teamRole}-${index}`}>
                  <span
                    className={styles.shield}
                    data-role={row.teamRole}
                    title={row.teamLabel || undefined}
                  >
                    <IconShield />
                  </span>
                  <div className={styles.formCopy}>
                    {row.teamLabel ? (
                      <span className={styles.formTeam}>{row.teamLabel}</span>
                    ) : null}
                    <span className={styles.formText}>{row.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.cardBody}>Yeterli form serisi yok.</p>
          )}
        </article>
      </div>

      <p className={styles.disclaimer}>{disclaimer}</p>
    </section>
  );
}
