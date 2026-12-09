import Link from "next/link";

import type { FinishedMatchIntel } from "@/lib/finished-match-intel";
import { teamHubPath } from "@/lib/team-hub-shared";

import styles from "./finished-match-intel-panel.module.css";

function fmt(value: number | null, unit: "%" | "" = ""): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const n = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return unit === "%" ? `${n}%` : n;
}

function fmtMv(value: number | null, currency: string | null): string | null {
  if (value == null) return null;
  const cur = currency ?? "EUR";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M ${cur}`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K ${cur}`;
  return `${Math.round(value)} ${cur}`;
}

function DualBar({
  label,
  home,
  away,
  unit = "",
}: {
  label: string;
  home: number | null;
  away: number | null;
  unit?: "%" | "";
}) {
  const h = home ?? 0;
  const a = away ?? 0;
  const total = h + a || 1;
  const homePct = Math.round((h / total) * 100);
  const awayPct = 100 - homePct;
  return (
    <div className={styles.statRow}>
      <span className={styles.statHome}>{fmt(home, unit)}</span>
      <div className={styles.statMid}>
        <span className={styles.statLabel}>{label}</span>
        <div className={styles.barTrack} aria-hidden>
          <i style={{ width: `${homePct}%` }} />
          <b style={{ width: `${awayPct}%` }} />
        </div>
      </div>
      <span className={styles.statAway}>{fmt(away, unit)}</span>
    </div>
  );
}

export function FinishedMatchIntelPanel({
  intel,
  t,
}: {
  intel: FinishedMatchIntel;
  t: (source: string) => string;
}) {
  const showOverview = intel.pairStats.length > 0;
  const showBins = intel.hasGoalTimes;
  const showMomentum = intel.momentum != null && intel.momentum.length > 1;
  const showLineups = Boolean(intel.lineups.home || intel.lineups.away);

  if (!showOverview && !showBins && !showMomentum && !showLineups) {
    return (
      <section className={styles.panel} aria-label={t("Match overview")}>
        <header className={styles.head}>
          <h2>{t("Match overview")}</h2>
        </header>
        <p className={styles.empty}>
          {t("No finished-match statistics in Neon for this fixture yet.")}
        </p>
      </section>
    );
  }

  return (
    <div className={styles.stack}>
      {showOverview ? (
        <section className={styles.panel} aria-label={t("Match overview")}>
          <header className={styles.head}>
            <h2>{t("Match overview")}</h2>
            <span>
              <Link href={teamHubPath(intel.homeTeamId)}>{intel.homeName}</Link>
              {" · "}
              <Link href={teamHubPath(intel.awayTeamId)}>{intel.awayName}</Link>
            </span>
          </header>
          <div className={styles.stats}>
            {intel.pairStats.map((row) => (
              <DualBar
                key={row.key}
                label={t(row.labelEn)}
                home={row.home}
                away={row.away}
                unit={row.unit ?? ""}
              />
            ))}
          </div>
        </section>
      ) : null}

      {showBins ? (
        <section className={styles.panel} aria-label={t("Goal distribution")}>
          <header className={styles.head}>
            <h2>{t("Goal distribution")}</h2>
            <span>{t("15-minute bins")}</span>
          </header>
          <ul className={styles.bins}>
            {intel.goalBins.map((bin) => {
              const total = bin.homeGoals + bin.awayGoals;
              return (
                <li key={`${bin.from}-${bin.to}`}>
                  <span className={styles.binLabel}>
                    {bin.from}–{bin.to > 90 ? "90+" : bin.to}&apos;
                  </span>
                  <div className={styles.binBars} aria-hidden>
                    <i
                      style={{
                        height: `${8 + bin.homeGoals * 10}px`,
                        opacity: bin.homeGoals ? 1 : 0.25,
                      }}
                    />
                    <b
                      style={{
                        height: `${8 + bin.awayGoals * 10}px`,
                        opacity: bin.awayGoals ? 1 : 0.25,
                      }}
                    />
                  </div>
                  <span className={styles.binCount}>
                    {bin.homeGoals}–{bin.awayGoals}
                    {total === 0 ? "" : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {showMomentum ? (
        <section className={styles.panel} aria-label={t("Match momentum")}>
          <header className={styles.head}>
            <h2>{t("Match momentum")}</h2>
            <span>{t("Event pressure proxy")}</span>
          </header>
          <div className={styles.momentum}>
            {intel.momentum!.map((p, idx) => {
              const pct = Math.round(((p.pressure + 1) / 2) * 100);
              return (
                <div key={`${p.minute}-${idx}`} className={styles.momRow}>
                  <span>{p.minute}&apos;</span>
                  <div className={styles.momTrack}>
                    <i style={{ left: `${pct}%` }} />
                  </div>
                  <small>{p.label}</small>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {showLineups ? (
        <section className={styles.panel} aria-label={t("Lineups")}>
          <header className={styles.head}>
            <h2>{t("Lineups")}</h2>
            <span>{t("Pitch XI from Neon")}</span>
          </header>
          <div className={styles.lineupGrid}>
            {[intel.lineups.home, intel.lineups.away].map((side) => {
              if (!side) return null;
              const starters = side.players.filter((p) => p.starter);
              const bench = side.players.filter((p) => !p.starter);
              return (
                <div key={side.teamId} className={styles.lineupSide}>
                  <div className={styles.lineupHead}>
                    <Link href={teamHubPath(side.teamId)}>
                      <strong>{side.teamName}</strong>
                    </Link>
                    <small>
                      {side.formation ?? "—"}
                      {side.confirmed ? ` · ${t("Confirmed")}` : ""}
                    </small>
                  </div>
                  <ul className={styles.xi}>
                    {starters.map((p) => {
                      const mv = fmtMv(p.marketValue, p.marketValueCurrency);
                      return (
                        <li key={p.playerId}>
                          <span className={styles.shirt}>
                            {p.shirtNumber ?? "·"}
                          </span>
                          <div>
                            <strong>
                              {p.name}
                              {p.captain ? " (C)" : ""}
                            </strong>
                            <small>
                              {[
                                p.position,
                                p.nationality,
                                p.age != null ? `${p.age}` : null,
                                p.heightCm != null ? `${p.heightCm}cm` : null,
                                p.rating != null ? p.rating.toFixed(1) : null,
                                mv,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </small>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {bench.length ? (
                    <details className={styles.bench}>
                      <summary>
                        {t("Bench")} ({bench.length})
                      </summary>
                      <ul>
                        {bench.map((p) => (
                          <li key={`b-${p.playerId}`}>
                            {p.shirtNumber != null ? `#${p.shirtNumber} ` : ""}
                            {p.name}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className={styles.panelMuted} aria-label={t("Where to watch")}>
        <h2>{t("Where to watch")}</h2>
        <p>{t(intel.tv.note)}</p>
      </section>
    </div>
  );
}
