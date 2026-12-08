import type { ClassicVsSignalCompare } from "@/modules/signal-engine";

import styles from "./signal-vs-classic-infographic.module.css";

function formatPct(value: number | null): string {
  if (value === null) return "—";
  return `%${value.toFixed(1)}`;
}

function formatBrier(value: number | null): string {
  if (value === null) return "—";
  return value.toFixed(3);
}

function barWidth(value: number | null, max = 100): string {
  if (value === null || max <= 0) return "0%";
  return `${Math.max(4, Math.min(100, (value / max) * 100))}%`;
}

export function SignalVsClassicInfographic({
  compare,
}: {
  compare: ClassicVsSignalCompare;
}) {
  const delta = compare.hitRateDeltaPp;
  const deltaTone =
    delta === null
      ? styles.deltaFlat
      : delta > 0
        ? styles.deltaUp
        : delta < 0
          ? styles.deltaDown
          : styles.deltaFlat;

  const deltaLabel =
    delta === null
      ? "Δ isabet: yetersiz örnek"
      : delta > 0
        ? `Signal +${delta.toFixed(1)} pp isabet`
        : delta < 0
          ? `Signal ${delta.toFixed(1)} pp isabet`
          : "Isabet eşit";

  const maxHit = Math.max(
    compare.classic.hitRate ?? 0,
    compare.signal.hitRate ?? 0,
    1,
  );

  return (
    <section className={styles.panel} aria-label="WinIQ Classic vs Signal">
      <header className={styles.header}>
        <div className={styles.headerMain}>
          <p className={styles.eyebrow}>ENGINE COMPARE</p>
          <h2>WinIQ Classic vs WinIQ Signal</h2>
          <p className={styles.subtitle}>
            Neon settled SmartPickHistory isabet / Brier. Classic publish/default kalır;
            Signal parallel karşılaştırma motorudur.
          </p>
        </div>
        <div className={`${styles.deltaBadge} ${deltaTone}`} aria-live="polite">
          {deltaLabel}
        </div>
      </header>

      {compare.emptyReason ? (
        <p className={styles.empty}>{compare.emptyReason}</p>
      ) : null}

      <div className={styles.lanes}>
        <article className={styles.lane}>
          <div className={styles.laneHead}>
            <span className={styles.engineTag}>{compare.classic.engineName}</span>
            <small>{compare.classic.modelVersionLabel}</small>
          </div>
          <strong className={styles.metric}>{formatPct(compare.classic.hitRate)}</strong>
          <span className={styles.metricLabel}>isabet</span>
          <div className={styles.barTrack} aria-hidden>
            <div
              className={`${styles.barFill} ${styles.barClassic}`}
              style={{ width: barWidth(compare.classic.hitRate, maxHit) }}
            />
          </div>
          <dl className={styles.meta}>
            <div>
              <dt>Örnek</dt>
              <dd>{compare.classic.samples}</dd>
            </div>
            <div>
              <dt>Brier</dt>
              <dd>{formatBrier(compare.classic.brier)}</dd>
            </div>
            <div>
              <dt>W / L</dt>
              <dd>
                {compare.classic.wins} / {compare.classic.losses}
              </dd>
            </div>
          </dl>
        </article>

        <article className={`${styles.lane} ${styles.laneSignal}`}>
          <div className={styles.laneHead}>
            <span className={`${styles.engineTag} ${styles.engineTagSignal}`}>
              {compare.signal.engineName}
            </span>
            <small>{compare.signal.modelVersionLabel}</small>
          </div>
          <strong className={styles.metric}>{formatPct(compare.signal.hitRate)}</strong>
          <span className={styles.metricLabel}>isabet</span>
          <div className={styles.barTrack} aria-hidden>
            <div
              className={`${styles.barFill} ${styles.barSignal}`}
              style={{ width: barWidth(compare.signal.hitRate, maxHit) }}
            />
          </div>
          <dl className={styles.meta}>
            <div>
              <dt>Örnek</dt>
              <dd>{compare.signal.samples}</dd>
            </div>
            <div>
              <dt>Brier</dt>
              <dd>{formatBrier(compare.signal.brier)}</dd>
            </div>
            <div>
              <dt>W / L</dt>
              <dd>
                {compare.signal.wins} / {compare.signal.losses}
              </dd>
            </div>
          </dl>
        </article>
      </div>

      <footer className={styles.footer}>
        <span>
          Min örnek: {compare.minSamplesRequired}
          {compare.insufficientSample ? " · yetersiz örnek (uplift yok)" : ""}
        </span>
        {compare.brierDelta !== null ? (
          <span>
            Brier Δ {compare.brierDelta > 0 ? "+" : ""}
            {compare.brierDelta.toFixed(3)}
            {compare.brierDelta < 0 ? " (Signal daha iyi)" : compare.brierDelta > 0 ? " (Classic daha iyi)" : ""}
          </span>
        ) : null}
      </footer>
    </section>
  );
}
