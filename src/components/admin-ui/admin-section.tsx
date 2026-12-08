import type { ReactNode } from "react";

import styles from "./admin-ui.module.css";

type AdminSectionProps = {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
};

export function AdminSection({
  title,
  subtitle,
  children,
  className,
}: AdminSectionProps) {
  return (
    <section className={[styles.section, className].filter(Boolean).join(" ")}>
      {title ? <h2 className={styles.sectionTitle}>{title}</h2> : null}
      {subtitle ? <p className={styles.sectionSubtitle}>{subtitle}</p> : null}
      {children}
    </section>
  );
}
