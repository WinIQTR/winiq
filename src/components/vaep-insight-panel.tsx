import type { MemberVaepInsight } from "@/modules/socceraction-vaep/types";

import styles from "./vaep-insight-panel.module.css";

export function VaepInsightPanel({
  insight,
  locale = "tr",
}: {
  insight: MemberVaepInsight;
  locale?: "tr" | "en";
}) {
  if (insight.kind === "unavailable") {
    return (
      <section className={styles.root} aria-label={locale === "tr" ? insight.titleTr : insight.titleEn}>
        <header className={styles.head}>
          <p className={styles.eyebrow} data-no-translate>
            VAEP / xT
          </p>
          <h3>{locale === "tr" ? insight.titleTr : insight.titleEn}</h3>
        </header>
        <p className={styles.body}>
          {locale === "tr" ? insight.bodyTr : insight.bodyEn}
        </p>
      </section>
    );
  }

  const { report } = insight;
  const top = [...report.xt.actions]
    .filter((row) => row.deltaXt > 0)
    .sort((a, b) => b.deltaXt - a.deltaXt)
    .slice(0, 4);

  return (
    <section className={styles.root} data-sample="true" aria-label={locale === "tr" ? insight.titleTr : insight.titleEn}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow} data-no-translate>
            VAEP / xT · OFFLINE
          </p>
          <h3>{locale === "tr" ? insight.titleTr : insight.titleEn}</h3>
          <p className={styles.meta}>
            {report.label} · SPADL {report.spadlCount} · +ΔxT{" "}
            {report.xt.totalPositiveDelta.toFixed(4)}
          </p>
        </div>
        <span className={styles.badge} data-tone="pending">
          VAEP {report.vaep.status}
        </span>
      </header>

      {top.length ? (
        <ul className={styles.list}>
          {top.map((row) => (
            <li key={row.actionId}>
              <strong>
                #{row.actionId} {row.typeName}
              </strong>
              <span>+{row.deltaXt.toFixed(4)} xT</span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className={styles.disclaimer}>
        {locale === "tr" ? report.disclaimerTr : report.disclaimerEn}
      </p>
    </section>
  );
}
