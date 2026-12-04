import type { ScoresDateRange } from "./types";

export const SCORES_TZ = "Europe/Istanbul";

export function istanbulDayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SCORES_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Istanbul midnight as Instant (UTC+3 fixed — TR no longer observes DST). */
export function istanbulDayStart(dayKey: string): Date {
  return new Date(`${dayKey}T00:00:00+03:00`);
}

export function addIstanbulDays(dayKey: string, delta: number): string {
  const start = istanbulDayStart(dayKey);
  const next = new Date(start.getTime() + delta * 86_400_000);
  return istanbulDayKey(next);
}

export type ScoresWindow = {
  fromDayKey: string;
  toDayKeyExclusive: string;
  from: Date;
  toExclusive: Date;
  dayLabelTr: string;
  dayLabelEn: string;
};

export function resolveScoresWindow(
  range: ScoresDateRange,
  now = new Date(),
): ScoresWindow {
  const today = istanbulDayKey(now);

  if (range === "today") {
    const from = istanbulDayStart(today);
    const toExclusive = new Date(from.getTime() + 86_400_000);
    return {
      fromDayKey: today,
      toDayKeyExclusive: addIstanbulDays(today, 1),
      from,
      toExclusive,
      dayLabelTr: "Bugün",
      dayLabelEn: "Today",
    };
  }

  if (range === "tomorrow") {
    const tomorrow = addIstanbulDays(today, 1);
    const from = istanbulDayStart(tomorrow);
    const toExclusive = new Date(from.getTime() + 86_400_000);
    return {
      fromDayKey: tomorrow,
      toDayKeyExclusive: addIstanbulDays(tomorrow, 1),
      from,
      toExclusive,
      dayLabelTr: "Yarın",
      dayLabelEn: "Tomorrow",
    };
  }

  const days = range === "days3" ? 3 : 5;
  const fromDayKey = addIstanbulDays(today, -(days - 1));
  const from = istanbulDayStart(fromDayKey);
  const toExclusive = new Date(istanbulDayStart(today).getTime() + 86_400_000);
  return {
    fromDayKey,
    toDayKeyExclusive: addIstanbulDays(today, 1),
    from,
    toExclusive,
    dayLabelTr: `Son ${days} gün`,
    dayLabelEn: `Last ${days} days`,
  };
}

export function formatKickoffLabel(
  iso: string,
  locale: "tr" | "en" = "tr",
): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    timeZone: SCORES_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
