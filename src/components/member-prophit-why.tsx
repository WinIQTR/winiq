"use client";

import { useLanguage } from "@/components/language-provider";
import type { ProphitWhyDriver } from "@/modules/prophit-filters";

import styles from "./member-prophit-filters.module.css";

export function MemberProphitWhy({
  drivers,
}: {
  drivers: ProphitWhyDriver[];
}) {
  const { t } = useLanguage();
  if (!drivers.length) return null;

  return (
    <div className={styles.whyRow} aria-label={t("Why")}>
      {drivers.map((driver) => (
        <span className={styles.whyChip} key={driver.key}>
          <strong>{t(driver.label)}</strong>
          <span title={driver.detail}>{driver.detail}</span>
        </span>
      ))}
    </div>
  );
}
