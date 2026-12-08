import styles from "./admin-ui.module.css";

type AdminMetricProps = {
  value: string | number;
  label: string;
  tone?: "accent" | "warn" | "info";
};

export function AdminMetric({ value, label, tone = "accent" }: AdminMetricProps) {
  return (
    <div className={styles.metricHighlight} data-tone={tone}>
      <strong className={styles.metricValue}>{value}</strong>
      <span className={styles.metricLabel}>{label}</span>
    </div>
  );
}
