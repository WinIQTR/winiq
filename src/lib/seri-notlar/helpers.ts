import type {
  SeriCompetitionKind,
  SeriMatchSample,
  SeriNote,
  SeriPeriod,
  SeriScope,
  SeriStatValue,
  SeriVenue,
} from "./types";

export const LOW_SAMPLE_THRESHOLD = 5;
export const WINDOWS = [5, 10] as const;

export function resultOf(gf: number, ga: number): "W" | "D" | "L" {
  if (gf > ga) return "W";
  if (gf < ga) return "L";
  return "D";
}

export function pointsOf(gf: number, ga: number): number {
  if (gf > ga) return 3;
  if (gf === ga) return 1;
  return 0;
}

export function takeLast<T>(list: readonly T[], n: number): T[] {
  if (n <= 0 || list.length === 0) return [];
  return list.slice(Math.max(0, list.length - n));
}

export function periodForWindow(n: number): SeriPeriod {
  if (n <= 5) return "last5";
  if (n <= 10) return "last10";
  return "season";
}

export function filterScope(
  samples: readonly SeriMatchSample[],
  scope: SeriScope,
): SeriMatchSample[] {
  if (scope === "league") {
    return samples.filter((s) => s.competitionKind === "league");
  }
  return [...samples];
}

export function filterVenue(
  samples: readonly SeriMatchSample[],
  venue: "home" | "away" | "overall",
): SeriMatchSample[] {
  if (venue === "overall") return [...samples];
  return samples.filter((s) => s.venue === venue);
}

export function windowSamples(
  samples: readonly SeriMatchSample[],
  preferred: number,
  venue: SeriVenue = "overall",
  scope: SeriScope = "league",
): SeriMatchSample[] {
  const scoped = filterVenue(filterScope(samples, scope), venue);
  if (scoped.length === 0) return [];
  const n = Math.min(preferred, scoped.length);
  return takeLast(scoped, n);
}

export function avg(nums: readonly number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function rate(count: number, n: number): number | null {
  if (n <= 0) return null;
  return count / n;
}

export function pctLabel(r: number | null): string | null {
  if (r == null || !Number.isFinite(r)) return null;
  return `%${Math.round(r * 100)}`;
}

export function avgLabel(v: number | null, digits = 2): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return v.toFixed(digits);
}

export function countLabel(count: number, n: number): string {
  return `${count}/${n}`;
}

export function formString(samples: readonly SeriMatchSample[]): string {
  return samples
    .map((s) => resultOf(s.gf, s.ga))
    .map((r) => (r === "W" ? "G" : r === "D" ? "B" : "M"))
    .join("");
}

export function isLowSample(n: number): boolean {
  return n > 0 && n < LOW_SAMPLE_THRESHOLD;
}

export const GOAL_BUCKETS = [
  "1-15",
  "16-30",
  "31-45+",
  "46-60",
  "61-75",
  "76-90+",
] as const;

export function goalMinute(elapsed: number): string {
  if (elapsed < 16) return "1-15";
  if (elapsed < 31) return "16-30";
  if (elapsed <= 45) return "31-45+";
  if (elapsed < 61) return "46-60";
  if (elapsed < 76) return "61-75";
  return "76-90+";
}

export function secondHalfGoals(sample: SeriMatchSample): {
  gf: number | null;
  ga: number | null;
} {
  if (sample.htGf == null || sample.htGa == null) return { gf: null, ga: null };
  return {
    gf: Math.max(0, sample.gf - sample.htGf),
    ga: Math.max(0, sample.ga - sample.htGa),
  };
}

export function competitionKindFromLeagueType(
  type: string | null | undefined,
): SeriCompetitionKind {
  const t = (type ?? "").toLowerCase();
  if (t.includes("cup") || t.includes("kupa")) return "cup";
  if (t.includes("friendly") || t.includes("hazırlık")) return "other";
  return "league";
}

export function competitionKindFromConfig(
  kind: string | null | undefined,
): SeriCompetitionKind {
  if (kind === "DOMESTIC_LEAGUE" || kind === "league") return "league";
  if (
    kind === "DOMESTIC_CUP" ||
    kind === "INTERNATIONAL_CUP" ||
    kind === "cup" ||
    kind?.includes("CUP")
  ) {
    return "cup";
  }
  if (kind === "FRIENDLY" || kind === "other") return "other";
  return "league";
}

export function makeStat(input: {
  key: string;
  labelEn: string;
  value: string | null;
  rate?: number | null;
  sampleSize: number;
  period: SeriPeriod;
  scope?: SeriScope;
  venue?: SeriVenue;
}): SeriStatValue {
  const available = input.value != null && input.sampleSize > 0;
  return {
    key: input.key,
    labelEn: input.labelEn,
    value: available ? input.value : null,
    rate: available ? (input.rate ?? null) : null,
    sampleSize: input.sampleSize,
    period: input.period,
    scope: input.scope ?? "league",
    venue: input.venue ?? "overall",
    lowSample: isLowSample(input.sampleSize),
    available,
  };
}

export function makeNote(input: {
  sourceEn: string;
  vars?: Record<string, string>;
  sampleSize: number;
  period: SeriPeriod;
  scope?: SeriScope;
}): SeriNote {
  return {
    sourceEn: input.sourceEn,
    vars: input.vars ?? {},
    sampleSize: input.sampleSize,
    period: input.period,
    scope: input.scope ?? "league",
    lowSample: isLowSample(input.sampleSize),
  };
}

export function nonemptyNums(
  samples: readonly SeriMatchSample[],
  pick: (s: SeriMatchSample) => number | null | undefined,
): number[] {
  const out: number[] = [];
  for (const s of samples) {
    const v = pick(s);
    if (v != null && Number.isFinite(v)) out.push(v);
  }
  return out;
}

export function formatNote(
  note: SeriNote,
  t: (source: string) => string = (s) => s,
): string {
  let text = t(note.sourceEn);
  for (const [key, value] of Object.entries(note.vars)) {
    text = text.replaceAll(`{${key}}`, value);
  }
  return text;
}
