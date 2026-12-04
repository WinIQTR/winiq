import Link from "next/link";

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
      <header className="topbar dashboard-topbar">
        <div>
          <p className="eyebrow">VERİ</p>
          <h1>odds-api mock harness</h1>
          <p className="subtitle">
            OpenAPI-shaped fixture → WinIQ oran araştırması karşılaştırması.
            Ücretli odds vendor yok; canlı kaynak API-Football + Neon.
          </p>
        </div>
        <Link className="member-plan-link" href="/admin/data-centre">
          ← Veri merkezi
        </Link>
      </header>

      <section style={{ padding: "0 24px 32px", display: "grid", gap: 16 }}>
        <article className="admin-card">
          <h2>Sözleşme / mock</h2>
          <p className="admin-description">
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
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>contractOk: {report.contractOk ? "true" : "false"}</li>
            <li>event_id: {report.eventId}</li>
            <li>winiqMatchId: {report.winiqMatchId}</li>
            <li>quotes: {report.quoteCount}</li>
            <li>buckets: {report.comparableBuckets}</li>
            <li>oran sapması: {report.oranSapmasiCount}</li>
            <li>books: {report.bookmakerKeys.join(", ")}</li>
          </ul>
          <p className="admin-description">{report.disclaimerTr}</p>
        </article>

        <article className="admin-card">
          <h2>Oran sapması (mock)</h2>
          {top.length ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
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
            <p className="admin-description">Mock örnekte oran sapması yok.</p>
          )}
        </article>

        <article className="admin-card">
          <h2>Doğrulama</h2>
          <p className="admin-description">
            <code>ODDS_API_MOCK=1 npm run test:odds-api-mock-v4</code>
            {" · "}
            <code>npm run test:odds-research</code>
          </p>
        </article>
      </section>
    </PageShell>
  );
}
