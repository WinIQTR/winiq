import type { ReactNode } from "react";
import Link from "next/link";

import styles from "./admin-ui.module.css";

type Action = {
  href: string;
  label: string;
  accent?: "neon" | "default";
};

type AdminPageHeaderProps = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: Action[];
  metric?: ReactNode;
  children?: ReactNode;
};

export function AdminPageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  metric,
  children,
}: AdminPageHeaderProps) {
  return (
    <header className={`${styles.pageHeader} admin-header topbar dashboard-topbar`}>
      <div className={styles.pageHeaderMain}>
        <p className={`${styles.eyebrow} eyebrow`}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        {subtitle ? (
          <p className={`${styles.subtitle} subtitle`}>{subtitle}</p>
        ) : null}
      </div>
      {(actions?.length || metric || children) ? (
        <div className={styles.actions}>
          {metric}
          {children}
          {actions?.map((action) => (
            <Link
              key={`${action.href}-${action.label}`}
              href={action.href}
              className={
                action.accent === "neon" ? styles.actionLinkNeon : styles.actionLink
              }
              data-accent={action.accent === "neon" ? "neon" : undefined}
            >
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}
    </header>
  );
}
