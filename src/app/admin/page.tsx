import { AdminPageHeader, adminUiStyles } from "@/components/admin-ui";
import { PageShell } from "@/components/page-shell";
import { SignalVsClassicInfographic } from "@/components/signal-vs-classic-infographic";
import { loadClassicVsSignalCompare } from "@/modules/signal-engine";

import styles from "./admin-page.module.css";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const compare = await loadClassicVsSignalCompare();
  const classicHit =
    compare.classic.hitRate === null
      ? "—"
      : `%${compare.classic.hitRate.toFixed(1)}`;
  const signalHit =
    compare.signal.hitRate === null
      ? "—"
      : `%${compare.signal.hitRate.toFixed(1)}`;

  return (
    <PageShell>
      <AdminPageHeader
        eyebrow="ADMIN · WINIQ"
        title="Yönetim ana sayfa"
        subtitle="Classic (`classic` / v1.1-20-80-dc-temp) yayın varsayılanı. Signal (`signal` / v0.1-signal-blend) parallel karşılaştırma motoru."
        actions={[
          { href: "/operations", label: "Operasyonlar", accent: "neon" },
          { href: "/evaluation", label: "Evaluation" },
          { href: "/predictions", label: "Tahminler" },
        ]}
      />

      <div className={`${styles.stack} ${adminUiStyles.stack}`}>
        <div className={adminUiStyles.cardGrid} aria-label="Motor özet metrikleri">
          <article className={adminUiStyles.card}>
            <p className={adminUiStyles.metricLabel}>Classic isabet</p>
            <strong className={adminUiStyles.metricValue}>{classicHit}</strong>
            <p className={adminUiStyles.cardDesc}>
              {compare.classic.samples} örnek · Brier{" "}
              {compare.classic.brier?.toFixed(3) ?? "—"}
            </p>
          </article>
          <article className={adminUiStyles.card}>
            <p className={adminUiStyles.metricLabel}>Signal isabet</p>
            <strong className={adminUiStyles.metricValue}>{signalHit}</strong>
            <p className={adminUiStyles.cardDesc}>
              {compare.signal.samples} örnek · Brier{" "}
              {compare.signal.brier?.toFixed(3) ?? "—"}
            </p>
          </article>
          <article className={adminUiStyles.card}>
            <p className={adminUiStyles.metricLabel}>Δ isabet</p>
            <strong className={adminUiStyles.metricValue}>
              {compare.hitRateDeltaPp === null
                ? "—"
                : `${compare.hitRateDeltaPp > 0 ? "+" : ""}${compare.hitRateDeltaPp.toFixed(1)} pp`}
            </strong>
            <p className={adminUiStyles.cardDesc}>
              Min örnek {compare.minSamplesRequired}
              {compare.insufficientSample ? " · yetersiz örnek" : ""}
            </p>
          </article>
        </div>

        <SignalVsClassicInfographic compare={compare} />
        <p className={styles.note}>
          <strong>Mimari:</strong> Signal, Classic 1X2 olasılıklarını soft-tilt
          eder ve O/U 2.5 + BTTS için λ’yı aynı Poisson ailesinde ayarlar.
          Fiziksel boy/kilo skora girmez; DRAW audit-only. Canlıya alma ayrı
          onay ister.
        </p>
      </div>
    </PageShell>
  );
}
