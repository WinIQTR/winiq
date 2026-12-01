import { loadSmartCouponPerformance } from "@/lib/smart-coupon-performance-data";

export type WeeklyCouponSuccessRow = {
  weekKey: string;
  labelTr: string;
  from: string;
  to: string;
  total: number;
  settled: number;
  won: number;
  lost: number;
  pending: number;
  winRatePct: number | null;
  twoLegWinRatePct: number | null;
  twoLegWon: number;
  twoLegLost: number;
  deltaPct: number | null;
  twoLegDeltaPct: number | null;
  trend: "up" | "down" | "flat" | "new";
  twoLegTrend: "up" | "down" | "flat" | "new";
};

function istanbulWeekParts(value: Date): { year: number; week: number; from: Date; to: Date } {
  // ISO week, labeled in Europe/Istanbul calendar day of the timestamp.
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
  const local = new Date(`${key}T12:00:00+03:00`);
  const day = (local.getUTCDay() + 6) % 7; // Mon=0
  const monday = new Date(local);
  monday.setUTCDate(local.getUTCDate() - day);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);
  const year = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week =
    Math.floor(
      (thursday.getTime() - yearStart.getTime()) / (7 * 24 * 60 * 60 * 1000),
    ) + 1;
  return { year, week, from: monday, to: sunday };
}

function weekKeyOf(value: Date): string {
  const parts = istanbulWeekParts(value);
  return `${parts.year}-W${String(parts.week).padStart(2, "0")}`;
}

function labelTrOf(value: Date): string {
  const parts = istanbulWeekParts(value);
  const fmt = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Istanbul",
  });
  return `${parts.year} · Hafta ${parts.week} (${fmt.format(parts.from)}–${fmt.format(parts.to)})`;
}

function rate(won: number, lost: number): number | null {
  const decisive = won + lost;
  return decisive > 0 ? Math.round((won / decisive) * 1000) / 10 : null;
}

function trendOf(
  current: number | null,
  previous: number | null,
): "up" | "down" | "flat" | "new" {
  if (current == null) return "new";
  if (previous == null) return "new";
  const delta = Math.round((current - previous) * 10) / 10;
  if (delta > 0) return "up";
  if (delta < 0) return "down";
  return "flat";
}

export async function loadWeeklyCouponSuccess(
  limit = 5_000,
): Promise<WeeklyCouponSuccessRow[]> {
  const { rows } = await loadSmartCouponPerformance(limit);
  const buckets = new Map<
    string,
    {
      labelTr: string;
      from: string;
      to: string;
      total: number;
      won: number;
      lost: number;
      pending: number;
      twoWon: number;
      twoLost: number;
      twoPending: number;
      twoTotal: number;
    }
  >();

  for (const row of rows) {
    const key = weekKeyOf(row.publishedAt);
    const parts = istanbulWeekParts(row.publishedAt);
    const bucket = buckets.get(key) ?? {
      labelTr: labelTrOf(row.publishedAt),
      from: parts.from.toISOString(),
      to: parts.to.toISOString(),
      total: 0,
      won: 0,
      lost: 0,
      pending: 0,
      twoWon: 0,
      twoLost: 0,
      twoPending: 0,
      twoTotal: 0,
    };
    bucket.total += 1;
    if (row.result === "WON") bucket.won += 1;
    else if (row.result === "LOST") bucket.lost += 1;
    else if (row.result === "PENDING") bucket.pending += 1;

    if (row.legs.length === 2) {
      bucket.twoTotal += 1;
      if (row.result === "WON") bucket.twoWon += 1;
      else if (row.result === "LOST") bucket.twoLost += 1;
      else if (row.result === "PENDING") bucket.twoPending += 1;
    }
    buckets.set(key, bucket);
  }

  const ordered = [...buckets.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const weekly: WeeklyCouponSuccessRow[] = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const [weekKey, bucket] = ordered[index]!;
    const winRatePct = rate(bucket.won, bucket.lost);
    const twoLegWinRatePct = rate(bucket.twoWon, bucket.twoLost);
    const previous = weekly[index - 1] ?? null;
    const deltaPct =
      winRatePct == null || previous?.winRatePct == null
        ? null
        : Math.round((winRatePct - previous.winRatePct) * 10) / 10;
    const twoLegDeltaPct =
      twoLegWinRatePct == null || previous?.twoLegWinRatePct == null
        ? null
        : Math.round((twoLegWinRatePct - previous.twoLegWinRatePct) * 10) / 10;
    weekly.push({
      weekKey,
      labelTr: bucket.labelTr,
      from: bucket.from,
      to: bucket.to,
      total: bucket.total,
      settled: bucket.won + bucket.lost,
      won: bucket.won,
      lost: bucket.lost,
      pending: bucket.pending,
      winRatePct,
      twoLegWinRatePct,
      twoLegWon: bucket.twoWon,
      twoLegLost: bucket.twoLost,
      deltaPct,
      twoLegDeltaPct,
      trend: trendOf(winRatePct, previous?.winRatePct ?? null),
      twoLegTrend: trendOf(twoLegWinRatePct, previous?.twoLegWinRatePct ?? null),
    });
  }

  // Newest week first for the report list.
  return weekly.reverse();
}
