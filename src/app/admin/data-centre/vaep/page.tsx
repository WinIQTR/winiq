import { AdminMetric, AdminPageHeader, adminUiStyles } from "@/components/admin-ui";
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
      <AdminPageHeader
        eyebrow="VERİ"
        title="VAEP / xT foundation"
        subtitle="socceraction-inspired offline StatsBomb → SPADL → foundation xT. API-Football kotası kullanılmaz. Canlı maçlara uydurma skor yok."
        actions={[{ href: "/admin/data-centre", label: "← Veri merkezi" }]}
        metric={
          <AdminMetric
            value={report.spadlCount}
            label={`SPADL · +ΔxT ${report.xt.totalPositiveDelta.toFixed(3)}`}
            tone="info"
          />
        }
      />

      <div className={adminUiStyles.stack}>
        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Adapter notu</h2>
          <p className={adminUiStyles.sectionSubtitle}>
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
          <p className={adminUiStyles.sectionSubtitle}>
            Örnek dosya: <code>{samplePossessionPath()}</code>
          </p>
        </article>

        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Offline örnek özeti</h2>
          <p className={adminUiStyles.sectionSubtitle}>
            {sample.label} · {sample.sampleId} · events {sample.events.length} →
            SPADL {report.spadlCount} · +ΔxT {report.xt.totalPositiveDelta.toFixed(4)}{" "}
            · VAEP {report.vaep.status}
          </p>
          <ul className="admin-result-list">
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
      </div>
    </PageShell>
  );
}
