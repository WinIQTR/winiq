import type { SeriMatchReport } from "@/modules/seri-report";

import styles from "./seri-match-report.module.css";

const KIND_LABEL: Record<string, string> = {
  title: "Başlık",
  model: "Model",
  edge: "Edge",
  risk: "Risk",
  note: "Not",
};

export function SeriMatchReportCard({
  report,
  title = "Seri Notlar · maç raporu",
  disclaimer = "Yalnızca model / Neon gerçeklerinden üretilen kısa iskelet — LLM metni veya garanti değildir.",
}: {
  report: SeriMatchReport;
  title?: string;
  disclaimer?: string;
}) {
  if (!report.lines.length) return null;

  return (
    <section className={styles.root} aria-label={title}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow} data-no-translate>
            SERİ NOTLAR
          </p>
          <h3>{title}</h3>
        </div>
        <div className={styles.badges}>
          <span className={styles.badge} data-tone={report.direction}>
            {report.direction}
          </span>
          <span className={styles.badge} data-tone={report.edgeStatus}>
            {report.edgeStatus}
          </span>
        </div>
      </header>
      <ol className={styles.list}>
        {report.lines.map((line, index) => (
          <li key={`${line.kind}-${index}`}>
            <strong>{KIND_LABEL[line.kind] ?? line.kind}</strong>
            <span>{line.text}</span>
          </li>
        ))}
      </ol>
      <p className={styles.disclaimer}>{disclaimer}</p>
    </section>
  );
}
