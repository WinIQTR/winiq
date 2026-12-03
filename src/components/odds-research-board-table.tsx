"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import styles from "./odds-research-board.module.css";

import { groupOddsResearchRowsByMatch } from "@/modules/odds-research/board-view";
import type { OddsResearchRow } from "@/modules/odds-research/types";

const TZ = "Europe/Istanbul";

function formatKickoff(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatOdds(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

function formatPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function formatTime(date: Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function bookmakerLogoUrl(apiId: number | null | undefined): string | null {
  if (apiId == null || !Number.isFinite(apiId) || apiId <= 0) return null;
  return `https://media.api-sports.io/football/bookmakers/${apiId}.png`;
}

function DiffCell({ value }: { value: number | null | undefined }) {
  if (value == null || !Number.isFinite(value)) {
    return <span className={styles.nums}>—</span>;
  }
  const cls = value >= 0 ? styles.diffPos : styles.diffNeg;
  return <span className={cls}>{formatPct(value)}</span>;
}

function SignalCell({ row }: { row: OddsResearchRow }) {
  const sapma =
    row.oranSapmasi?.isOranSapmasi && row.status === "ok" ? row.oranSapmasi : null;
  const arb =
    row.teorikArbitraj?.present && row.status === "ok" ? row.teorikArbitraj : null;

  if (row.status === "insufficient") {
    return (
      <div className={styles.signalStack}>
        <span className={`${styles.badge} ${styles.badgeInsufficient}`}>
          Yetersiz kaynak
        </span>
        {row.statusMessage ? <span className={styles.matchMeta}>{row.statusMessage}</span> : null}
      </div>
    );
  }

  if (row.status === "missing" || row.status === "no_coverage") {
    return (
      <div className={styles.signalStack}>
        <span className={`${styles.badge} ${styles.badgeInsufficient}`}>Kapsam yok</span>
      </div>
    );
  }

  if (!sapma && !arb) {
    return <span className={styles.matchMeta}>—</span>;
  }

  return (
    <div className={styles.signalStack}>
      {sapma ? (
        <span className={`${styles.badge} ${styles.badgeSapma}`}>Oran sapması</span>
      ) : null}
      {arb ? (
        <span className={`${styles.badge} ${styles.badgeArb}`}>Teorik arbitraj adayı</span>
      ) : null}
      {arb?.legs?.length ? (
        <span className={styles.matchMeta}>
          {arb.legs
            .map(
              (leg) =>
                `${leg.selectionName} ${leg.decimalOdds.toFixed(2)} @ ${leg.bookmakerName}`,
            )
            .join(" · ")}
        </span>
      ) : null}
    </div>
  );
}

function FreshnessCell({ row }: { row: OddsResearchRow }) {
  const stale = row.status === "stale" || (row.freshness && !row.freshness.isFresh);
  const label = stale
    ? "Güncel değil"
    : row.freshness?.label === "Güncel"
      ? "Güncel"
      : row.freshness?.label ?? null;

  return (
    <div className={styles.freshness}>
      {label ? (
        <span
          className={`${styles.badge} ${stale ? styles.badgeStale : styles.badgeFresh}`}
        >
          {label}
        </span>
      ) : null}
      <span className={styles.freshnessTime}>{formatTime(row.lastUpdateAt)}</span>
    </div>
  );
}

function BookmakerCell({ row }: { row: OddsResearchRow }) {
  const logo = bookmakerLogoUrl(row.bestBookmakerApiId);
  return (
    <div className={styles.bestOdds}>
      <strong>{formatOdds(row.bestOdds)}</strong>
      <span className={styles.bookRow}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={styles.bookLogo}
            src={logo}
            alt=""
            width={18}
            height={18}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : null}
        <span>{row.bestBookmakerName ?? "—"}</span>
      </span>
    </div>
  );
}

function MarketCells({ row }: { row: OddsResearchRow }) {
  return (
    <>
      <td>
        <div className={styles.match}>
          <strong>{row.marketName}</strong>
          <span className={styles.selectionName}>
            {row.selectionName}
            {row.line != null ? ` (${row.line})` : ""}
          </span>
        </div>
      </td>
      <td>
        <BookmakerCell row={row} />
      </td>
      <td className={styles.nums}>{formatOdds(row.marketMedian)}</td>
      <td>
        <DiffCell value={row.bestVsMedianPct} />
      </td>
      <td className={styles.nums}>{row.bookmakerCount}</td>
      <td>
        <SignalCell row={row} />
      </td>
      <td className={styles.nums}>
        {row.movement.open && row.movement.last
          ? `${formatOdds(row.movement.open.decimalOdds)} → ${formatOdds(row.movement.last.decimalOdds)} (${formatPct(row.movement.changePctOpenToLast)})`
          : "—"}
      </td>
      <td>
        <FreshnessCell row={row} />
      </td>
    </>
  );
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function reviveRow(row: OddsResearchRow): OddsResearchRow {
  return {
    ...row,
    kickoffAt: asDate(row.kickoffAt) ?? new Date(0),
    lastUpdateAt: asDate(row.lastUpdateAt),
    bestBookmakerApiId: row.bestBookmakerApiId ?? null,
    movement: {
      ...row.movement,
      open: row.movement.open
        ? { ...row.movement.open, at: asDate(row.movement.open.at) ?? new Date(0) }
        : null,
      last: row.movement.last
        ? { ...row.movement.last, at: asDate(row.movement.last.at) ?? new Date(0) }
        : null,
      preKickoffLast: row.movement.preKickoffLast
        ? {
            ...row.movement.preKickoffLast,
            at: asDate(row.movement.preKickoffLast.at) ?? new Date(0),
          }
        : null,
    },
    teorikArbitraj: row.teorikArbitraj
      ? {
          ...row.teorikArbitraj,
          legs: row.teorikArbitraj.legs.map((leg) => ({
            ...leg,
            sourceUpdatedAt: asDate(leg.sourceUpdatedAt) ?? new Date(0),
            capturedAt: asDate(leg.capturedAt) ?? new Date(0),
          })),
        }
      : null,
    quotes: row.quotes ?? [],
  };
}

export function OddsResearchBoardTable({
  rows,
  matchHrefBase,
}: {
  rows: OddsResearchRow[];
  /** Prefix for match links, e.g. `/member/matches` → `/member/matches/{id}`. */
  matchHrefBase?: string;
}) {
  const hydratedRows = useMemo(() => rows.map(reviveRow), [rows]);
  const groups = useMemo(
    () => groupOddsResearchRowsByMatch(hydratedRows),
    [hydratedRows],
  );
  const [openIds, setOpenIds] = useState<Record<number, boolean>>({});

  if (!hydratedRows.length) return null;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Maç (Lig ve Başlangıç)</th>
            <th>Pazar / Seçim</th>
            <th>En İyi Oran</th>
            <th>Pazar Medyanı</th>
            <th>Fark</th>
            <th>Bahisçi Sayısı</th>
            <th>Sinyal Durumu</th>
            <th>Oran Hareketi</th>
            <th>Güncellik</th>
          </tr>
        </thead>
        {groups.map((group) => {
          const href = matchHrefBase
            ? `${matchHrefBase.replace(/\/$/, "")}/${group.matchId}`
            : null;
          const open = Boolean(openIds[group.matchId]);
          const extraCount = group.others.length;

          return (
            <tbody key={group.matchId} className={styles.matchGroup}>
              <tr className={styles.primaryRow}>
                <td>
                  <div className={styles.match}>
                    {href ? (
                      <Link href={href}>
                        <strong>
                          {group.homeTeam} – {group.awayTeam}
                        </strong>
                      </Link>
                    ) : (
                      <strong>
                        {group.homeTeam} – {group.awayTeam}
                      </strong>
                    )}
                    <span className={styles.matchMeta}>
                      {group.leagueName} • {formatKickoff(group.kickoffAt)}
                    </span>
                    {extraCount > 0 ? (
                      <button
                        type="button"
                        className={styles.expandBtn}
                        aria-expanded={open}
                        onClick={() =>
                          setOpenIds((prev) => ({
                            ...prev,
                            [group.matchId]: !prev[group.matchId],
                          }))
                        }
                      >
                        {open
                          ? "Diğer pazarları gizle"
                          : `+${extraCount} diğer pazar`}
                      </button>
                    ) : (
                      <span className={styles.singleMarket}>Tek pazar satırı</span>
                    )}
                  </div>
                </td>
                <MarketCells row={group.primary} />
              </tr>
              {open
                ? group.others.map((row) => (
                    <tr
                      key={`${row.matchId}|${row.marketKey}|${row.selectionKey}|${row.line ?? "n"}`}
                      className={styles.childRow}
                    >
                      <td>
                        <div className={styles.match}>
                          <span className={styles.childLabel}>Aynı maç</span>
                        </div>
                      </td>
                      <MarketCells row={row} />
                    </tr>
                  ))
                : null}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
