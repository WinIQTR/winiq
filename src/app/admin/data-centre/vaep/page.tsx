import Link from "next/link";

import { PageShell } from "@/components/page-shell";
import { VaepInsightPanel } from "@/components/vaep-insight-panel";
import { requireAdmin } from "@/lib/auth-session";
import {
  loadBundledStatsBombSample,
  memberVaepInsightForMatch,
  runOfflineVaepXtPipeline,
  samplePossessionPath,
} from "@/modules/socceraction-vaep";

export default async function AdminVaepFoundationPage() {
  await requireAdmin();

  const sample = loadBundledStatsBombSample();
  const report = runOfflineVaepXtPipeline(sample);
  const demoInsight = memberVaepInsightForMatch({
    showOfflineSample: true,
    sample,
  });
  const liveGate = memberVaepInsightForMatch({});

  const typeCounts = new Map<string, number>();
  for (const action of report.actions) {
    typeCounts.set(action.typeName, (typeCounts.get(action.typeName) ?? 0) + 1);
  }

  return (
    <PageShell>
      <header className="topbar dashboard-topbar">
        <div>
          <p className="eyebrow">VERİ</p>
          <h1>VAEP / xT foundation</h1>
          <p className="subtitle">
            socceraction-inspired offline StatsBomb → SPADL → foundation xT.
            API-Football kotası kullanılmaz. Canlı maçlara uydurma skor yok.
          </p>
        </div>
        <Link className="member-plan-link" href="/admin/data-centre">
          ← Veri merkezi
        </Link>
      </header>

      <section style={{ padding: "0 24px 32px", display: "grid", gap: 16 }}>
        <article className="admin-card">
          <h2>Adapter notu</h2>
          <p className="admin-description">
            Kaynak ilham:{" "}
            <a
              href="https://github.com/ML-KULeuven/socceraction"
              target="_blank"
              rel="noreferrer"
            >
              ML-KULeuven/socceraction
            </a>{" "}
            (MIT). Bu tur: TS tipler + SPADL-ish normalizer stub + 12×8 xT
            foundation grid + çevrimdışı örnek pipeline. VAEP skor modeli{" "}
            <strong>foundation_pending</strong>. Sofascore/Understat scrape yok.
          </p>
          <p className="admin-description">
            Örnek dosya: <code>{samplePossessionPath()}</code>
          </p>
        </article>

        <article className="admin-card">
          <h2>Offline örnek özeti</h2>
          <p className="admin-description">
            {sample.label} · {sample.sampleId} · events {sample.events.length} →
            SPADL {report.spadlCount} · +ΔxT {report.xt.totalPositiveDelta.toFixed(4)}{" "}
            · VAEP {report.vaep.status}
          </p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {[...typeCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([type, count]) => (
                <li key={type}>
                  {type}: {count}
                </li>
              ))}
          </ul>
        </article>

        <VaepInsightPanel insight={demoInsight} locale="tr" />
        <VaepInsightPanel insight={liveGate} locale="tr" />
      </section>
    </PageShell>
  );
}
