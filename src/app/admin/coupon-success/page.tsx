import Link from "next/link";

import { PageShell } from "@/components/page-shell";
import { loadCouponSuccessBaselines } from "@/lib/coupon-success-baselines";
import { loadWeeklyCouponSuccess } from "@/lib/coupon-success-weekly";

import styles from "./coupon-success-page.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function pct(value: number | null | undefined): string {
  return value == null ? "—" : `%${value.toFixed(1).replace(/\.0$/, "")}`;
}

function formatLocked(value: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(new Date(value));
}

function trendMark(trend: "up" | "down" | "flat" | "new"): string {
  if (trend === "up") return "✓↑";
  if (trend === "down") return "↓";
  if (trend === "flat") return "→";
  return "•";
}

function trendClass(trend: "up" | "down" | "flat" | "new"): string {
  if (trend === "up") return styles.trendUp;
  if (trend === "down") return styles.trendDown;
  if (trend === "flat") return styles.trendFlat;
  return styles.trendNew;
}

const BAND_LABEL: Record<string, string> = {
  SAFE: "Yüksek güven",
  BALANCED: "Dengeli",
  SURPRISE: "Sürpriz",
  WEAK: "Zayıf / izleme",
};

export default async function AdminCouponSuccessPage() {
  const [file, weekly] = await Promise.all([
    loadCouponSuccessBaselines(),
    loadWeeklyCouponSuccess().catch(() => []),
  ]);
  const baseline = file?.snapshots.find(
    (row) => row.id === "baseline-pre-improvements",
  );
  const after = file?.snapshots.find(
    (row) => row.id === "after-improvements",
  );

  return (
    <PageShell>
      <header className="topbar dashboard-topbar">
        <div>
          <p className="eyebrow">ADMIN · KARŞILAŞTIRMA</p>
          <h1>Kupon başarı yüzdesi</h1>
          <p className="subtitle">
            Baseline kilitli tarih + haftalık tutma oranı raporu. ✓↑ artış, ↓
            düşüş.
          </p>
        </div>
        <Link className={styles.back} href="/coupons?view=performance">
          Kupon performansı →
        </Link>
      </header>

      {!file || !baseline ? (
        <section className={styles.empty}>
          <strong>Baseline henüz yok</strong>
          <p>
            `data/coupon-success-baselines.json` bulunamadı. Capture script
            çalıştırılmalı.
          </p>
        </section>
      ) : (
        <main className={styles.page}>
          <section className={styles.lockCard}>
            <div>
              <p>KİLİTLİ TARİH</p>
              <h2>{file.lockedLabelTr}</h2>
              <span>
                {formatLocked(file.lockedAt)} · {file.timezone}
              </span>
            </div>
            <p>{file.noteTr}</p>
          </section>

          <section className={styles.compare}>
            <article className={styles.snapshot}>
              <p>{baseline.labelTr}</p>
              <strong>{pct(baseline.headlineWinRatePct)}</strong>
              <span>{baseline.headlineScopeTr}</span>
              <small>
                {baseline.sources.smartCoupons.twoLeg.won} kazandı ·{" "}
                {baseline.sources.smartCoupons.twoLeg.lost} kaybetti ·{" "}
                {baseline.sources.smartCoupons.twoLeg.settled} sonuçlandı
              </small>
            </article>

            <article className={`${styles.snapshot} ${styles.pendingSlot}`}>
              <p>{after?.labelTr ?? "İyileştirme sonrası"}</p>
              <strong>{pct(after?.headlineWinRatePct ?? null)}</strong>
              <span>
                {after?.headlineScopeTr ??
                  "A–H uygulandı; yeni dönem ölçümü sonraki haftalık satırlarda"}
              </span>
              <small>
                {after
                  ? `${after.sources.smartCoupons.twoLeg.won} kazandı · ${after.sources.smartCoupons.twoLeg.lost} kaybetti`
                  : "Haftalık listede bir sonraki kapanan hafta ile karşılaştır"}
              </small>
            </article>
          </section>

          <section className={styles.grid}>
            <article>
              <span>Tüm akıllı kuponlar</span>
              <strong>{pct(baseline.sources.smartCoupons.overall.winRatePct)}</strong>
              <small>
                {baseline.sources.smartCoupons.overall.won}/
                {baseline.sources.smartCoupons.overall.won +
                  baseline.sources.smartCoupons.overall.lost}{" "}
                · n={baseline.sources.smartCoupons.overall.total}
              </small>
            </article>
            <article>
              <span>2 maçlı kuponlar</span>
              <strong>{pct(baseline.sources.smartCoupons.twoLeg.winRatePct)}</strong>
              <small>
                {baseline.sources.smartCoupons.twoLeg.won}/
                {baseline.sources.smartCoupons.twoLeg.won +
                  baseline.sources.smartCoupons.twoLeg.lost}{" "}
                · n={baseline.sources.smartCoupons.twoLeg.total}
              </small>
            </article>
            <article>
              <span>SAFE · 2 maç</span>
              <strong>
                {pct(baseline.sources.smartCoupons.safeTwoLeg.winRatePct)}
              </strong>
              <small>
                {baseline.sources.smartCoupons.safeTwoLeg.won}/
                {baseline.sources.smartCoupons.safeTwoLeg.won +
                  baseline.sources.smartCoupons.safeTwoLeg.lost}{" "}
                · n={baseline.sources.smartCoupons.safeTwoLeg.total}
              </small>
            </article>
            <article>
              <span>Lig special</span>
              <strong>
                {pct(baseline.sources.leagueSpecial.overall.winRatePct)}
              </strong>
              <small>
                n={baseline.sources.leagueSpecial.overall.total} · henüz arşiv
                dolmaya başladı
              </small>
            </article>
          </section>

          <section className={styles.bands}>
            <header>
              <h3>Band bazında (baseline)</h3>
              <p>Bekleyen ve iadeler hariç gerçek tutma oranı.</p>
            </header>
            <div className={styles.bandGrid}>
              {baseline.sources.smartCoupons.byBand.map((row) => (
                <article key={row.band}>
                  <span>{BAND_LABEL[row.band] ?? row.band}</span>
                  <strong>{pct(row.winRatePct)}</strong>
                  <small>
                    {row.won} kazandı · {row.lost} kaybetti · {row.settled}{" "}
                    sonuçlandı
                  </small>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.weekly}>
            <header>
              <h3>Haftalık başarı raporu</h3>
              <p>
                Her satır bir ISO hafta. 2 maçlı tutma % bir önceki haftaya göre
                ✓↑ arttı / ↓ düştü.
              </p>
            </header>
            {weekly.length === 0 ? (
              <div className={styles.empty}>
                <strong>Haftalık kayıt yok</strong>
                <p>Yayımlanmış akıllı kupon geçmişi gelince burada listelenir.</p>
              </div>
            ) : (
              <ol className={styles.weekList}>
                {weekly.map((row) => (
                  <li key={row.weekKey} className={styles.weekRow}>
                    <div className={styles.weekLabel}>
                      <strong>{row.labelTr}</strong>
                      <span>
                        {row.won}W / {row.lost}L · n={row.total}
                      </span>
                    </div>
                    <div className={styles.weekRates}>
                      <div>
                        <small>Tümü</small>
                        <b>{pct(row.winRatePct)}</b>
                        <em className={trendClass(row.trend)}>
                          {trendMark(row.trend)}
                          {row.deltaPct == null
                            ? ""
                            : ` ${row.deltaPct > 0 ? "+" : ""}${row.deltaPct}`}
                        </em>
                      </div>
                      <div>
                        <small>2 maç</small>
                        <b>{pct(row.twoLegWinRatePct)}</b>
                        <em className={trendClass(row.twoLegTrend)}>
                          {trendMark(row.twoLegTrend)}
                          {row.twoLegDeltaPct == null
                            ? ""
                            : ` ${row.twoLegDeltaPct > 0 ? "+" : ""}${row.twoLegDeltaPct}`}
                        </em>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </main>
      )}
    </PageShell>
  );
}
