import Link from "next/link";

import styles from "./member-shortlist-tabs.module.css";

export function MemberShortlistTabs({
  active,
}: {
  active: "special" | "special-coupon" | "value";
}) {
  return (
    <nav className={styles.tabs} aria-label="Shortlists">
      <Link
        className={styles.tab}
        data-active={active === "special" ? "true" : undefined}
        href="/member/professional/special"
      >
        Özel Liste
      </Link>
      <Link
        className={styles.tab}
        data-active={active === "special-coupon" ? "true" : undefined}
        href="/member/professional/special-coupon"
      >
        Özel Kupon
      </Link>
      <Link
        className={styles.tab}
        data-active={active === "value" ? "true" : undefined}
        href="/member/value"
      >
        Değer Fırsatları
      </Link>
    </nav>
  );
}
