import Link from "next/link";

import { PageShell } from "@/components/page-shell";
import { SignalVsClassicInfographic } from "@/components/signal-vs-classic-infographic";
import { loadClassicVsSignalCompare } from "@/modules/signal-engine";

import styles from "./admin-page.module.css";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const compare = await loadClassicVsSignalCompare();

  return (
    <PageShell>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>ADMIN · WINIQ</p>
          <h1>Yönetim ana sayfa</h1>
          <p className={styles.subtitle}>
            Classic (`classic` / v1.1-20-80-dc-temp) yayın varsayılanı. Signal
            (`signal` / v0.1-signal-blend) parallel karşılaştırma motoru.
          </p>
        </div>
        <div className={styles.actions}>
          <Link href="/operations" data-accent="neon">
            Operasyonlar
          </Link>
          <Link href="/evaluation">Evaluation</Link>
          <Link href="/predictions">Tahminler</Link>
        </div>
      </header>

      <div className={styles.stack}>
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
