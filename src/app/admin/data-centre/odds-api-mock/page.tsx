import { AdminMetric, AdminPageHeader, adminUiStyles } from "@/components/admin-ui";
import { PageShell } from "@/components/page-shell";
import { requireAdmin } from "@/lib/auth-session";
import {
  DEFAULT_MOCK_FIXTURE_PATH,
  runOddsApiMockHarness,
} from "@/modules/odds-api-mock";

export default async function AdminOddsApiMockPage() {
  await requireAdmin();
  const report = runOddsApiMockHarness();
  const top = report.rows.filter((row) => row.isOranSapmasi).slice(0, 8);

  return (
    <PageShell>
      <AdminPageHeader
        eyebrow="VERİ"
        title="odds-api mock harness"
        subtitle="OpenAPI-shaped fixture → WinIQ oran araştırması karşılaştırması. Ücretli odds vendor yok; canlı kaynak API-Football + Neon."
        actions={[{ href: "/admin/data-centre", label: "← Veri merkezi" }]}
        metric={
          <AdminMetric
            value={report.oranSapmasiCount}
            label={`${report.quoteCount} quote · ${report.comparableBuckets} bucket`}
            tone={report.oranSapmasiCount > 0 ? "warn" : "accent"}
          />
        }
      />

      <div className={adminUiStyles.stack}>
        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Sözleşme / mock</h2>
          <p className={adminUiStyles.sectionSubtitle}>
            İlham:{" "}
            <a
              href="https://github.com/odds-api/odds-api"
              target="_blank"
              rel="noreferrer"
            >
              odds-api/odds-api
            </a>{" "}
            (`ODDS_API_MOCK=1`, OpenAPI snapshot). Fixture:{" "}
            <code>{DEFAULT_MOCK_FIXTURE_PATH}</code>
          </p>
          <ul className="admin-result-list">
            <li>contractOk: {report.contractOk ? "true" : "false"}</li>
            <li>event_id: {report.eventId}</li>
            <li>winiqMatchId: {report.winiqMatchId}</li>
            <li>quotes: {report.quoteCount}</li>
            <li>buckets: {report.comparableBuckets}</li>
            <li>oran sapması: {report.oranSapmasiCount}</li>
            <li>books: {report.bookmakerKeys.join(", ")}</li>
          </ul>
          <p className={adminUiStyles.sectionSubtitle}>{report.disclaimerTr}</p>
        </article>

        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Oran sapması (mock)</h2>
          {top.length ? (
            <ul className="admin-result-list">
              {top.map((row) => (
                <li key={`${row.bookmaker}-${row.marketKey}-${row.selectionKey}-${row.line}`}>
                  <strong>{row.bookmaker}</strong> · {row.marketKey}/
                  {row.selectionKey}
                  {row.line != null ? ` @${row.line}` : ""} · {row.odds.toFixed(2)}{" "}
                  vs medyan {row.leaveOneOutMedian?.toFixed(2) ?? "–"} ·{" "}
                  {row.deviationPct != null
                    ? `${row.deviationPct >= 0 ? "+" : ""}${row.deviationPct.toFixed(1)}%`
                    : "–"}{" "}
                  · n={row.bookmakerCount}
                </li>
              ))}
            </ul>
          ) : (
            <p className={adminUiStyles.sectionSubtitle}>
              Mock örnekte oran sapması yok.
            </p>
          )}
        </article>

        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Doğrulama</h2>
          <p className={adminUiStyles.sectionSubtitle}>
            <code>ODDS_API_MOCK=1 npm run test:odds-api-mock-v4</code>
            {" · "}
            <code>npm run test:odds-research</code>
          </p>
        </article>
      </div>
    </PageShell>
  );
}
