import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type {
  LeagueSpecialCoupon,
  LeagueSpecialCouponBoard,
  LeagueSpecialCouponDualBoard,
  LeagueSpecialCouponLeg,
} from "@/lib/league-special-coupons";
import { settleMarketSelection } from "@/lib/market-settlement";
import { resolveCouponSettlement, type CouponSettlement } from "@/lib/smart-coupon-performance";

const HISTORY_FILE_NAME = "league-special-coupon-history.json";

export function leagueSpecialCouponHistoryPath(): string {
  const override = process.env.LEAGUE_SPECIAL_COUPON_HISTORY_PATH?.trim();
  if (override) return override;
  // Keep cwd + data/ statically scoped so NFT/Turbopack does not walk the repo root.
  return join(/* turbopackIgnore: true */ process.cwd(), "data", HISTORY_FILE_NAME);
}

export const LEAGUE_SPECIAL_COUPON_HISTORY_PATH = join(
  /* turbopackIgnore: true */ process.cwd(),
  "data",
  HISTORY_FILE_NAME,
);

const SCHEMA_VERSION = 1;
const MAXIMUM_COUPONS = 400;

export type LeagueSpecialHistoryLeg = {
  matchId: number;
  kickoffAt: string;
  leagueApiId: number;
  leagueName: string;
  homeTeam: string;
  awayTeam: string;
  marketKey: string;
  market: string;
  selection: string;
  selectionLabel: string;
  probability: number;
  fairOdds: number | null;
  trustScore: number;
  result: CouponSettlement;
  actualHomeScore: number | null;
  actualAwayScore: number | null;
};

export type LeagueSpecialHistoryCoupon = {
  id: string;
  publicationKey: string;
  horizon?: "DAILY" | "WEEKLY";
  leagueApiId: number;
  leagueName: string;
  leagueShortName: string;
  country: string | null;
  publishedAt: string;
  settledAt: string | null;
  windowStart: string;
  windowEnd: string;
  averageTrustScore: number;
  averageProbability: number;
  combinedModelProbability: number;
  combinedFairOdds: number | null;
  result: CouponSettlement;
  profitUnits: number | null;
  legs: LeagueSpecialHistoryLeg[];
};

export type LeagueSpecialHistorySummary = {
  total: number;
  pending: number;
  settled: number;
  won: number;
  lost: number;
  voided: number;
  winRate: number | null;
  profitUnits: number;
};

export type LeagueSpecialCouponHistoryFile = {
  schemaVersion: number;
  updatedAt: string;
  coupons: LeagueSpecialHistoryCoupon[];
};

export type MatchScoreLookup = Record<
  number,
  { homeScore: number | null; awayScore: number | null; status?: string }
>;

function istanbulDateKey(value: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(value);
}

export function leagueSpecialCouponSignature(
  coupon: Pick<LeagueSpecialCoupon, "leagueApiId" | "legs"> & {
    horizon?: LeagueSpecialCoupon["horizon"];
  },
): string {
  return [
    coupon.horizon ?? "WEEKLY",
    coupon.leagueApiId,
    ...coupon.legs
      .map((leg) => `${leg.matchId}:${leg.marketKey}:${leg.selection}`)
      .sort(),
  ].join("|");
}

export function summarizeLeagueSpecialHistory(
  coupons: readonly LeagueSpecialHistoryCoupon[],
): LeagueSpecialHistorySummary {
  const total = coupons.length;
  const pending = coupons.filter((row) => row.result === "PENDING").length;
  const won = coupons.filter((row) => row.result === "WON").length;
  const lost = coupons.filter((row) => row.result === "LOST").length;
  const voided = coupons.filter((row) => row.result === "VOID").length;
  const settled = won + lost + voided;
  const decisive = won + lost;
  const profitUnits = coupons.reduce(
    (totalProfit, row) => totalProfit + (row.profitUnits ?? 0),
    0,
  );
  return {
    total,
    pending,
    settled,
    won,
    lost,
    voided,
    winRate: decisive > 0 ? Math.round((won / decisive) * 1000) / 10 : null,
    profitUnits: Math.round(profitUnits * 100) / 100,
  };
}

async function readHistoryFile(): Promise<LeagueSpecialCouponHistoryFile> {
  const path = leagueSpecialCouponHistoryPath();
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as LeagueSpecialCouponHistoryFile;
    if (!parsed || !Array.isArray(parsed.coupons)) {
      return { schemaVersion: SCHEMA_VERSION, updatedAt: new Date(0).toISOString(), coupons: [] };
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: parsed.updatedAt ?? new Date(0).toISOString(),
      coupons: parsed.coupons,
    };
  } catch {
    return { schemaVersion: SCHEMA_VERSION, updatedAt: new Date(0).toISOString(), coupons: [] };
  }
}

async function writeHistoryFile(file: LeagueSpecialCouponHistoryFile): Promise<void> {
  const path = leagueSpecialCouponHistoryPath();
  await mkdir(dirname(path), { recursive: true });
  const tempPath = `${path}.${process.pid}.tmp`;
  const payload = `${JSON.stringify(file, null, 2)}\n`;
  await writeFile(tempPath, payload, "utf8");
  await rename(tempPath, path);
}

function toHistoryLeg(leg: LeagueSpecialCouponLeg): LeagueSpecialHistoryLeg {
  return {
    matchId: leg.matchId,
    kickoffAt: leg.kickoffAt.toISOString(),
    leagueApiId: leg.leagueApiId,
    leagueName: leg.leagueName,
    homeTeam: leg.homeTeam,
    awayTeam: leg.awayTeam,
    marketKey: leg.marketKey,
    market: leg.market,
    selection: leg.selection,
    selectionLabel: leg.selectionLabel,
    probability: leg.probability,
    fairOdds: leg.fairOdds,
    trustScore: leg.trustScore,
    result: "PENDING",
    actualHomeScore: null,
    actualAwayScore: null,
  };
}

function settleLeg(
  leg: LeagueSpecialHistoryLeg,
  scores: MatchScoreLookup,
): LeagueSpecialHistoryLeg {
  if (leg.result !== "PENDING") return leg;
  const score = scores[leg.matchId];
  if (
    !score ||
    score.homeScore == null ||
    score.awayScore == null ||
    !Number.isInteger(score.homeScore) ||
    !Number.isInteger(score.awayScore)
  ) {
    return leg;
  }

  const settled = settleMarketSelection({
    marketKey: leg.marketKey,
    homeScore: score.homeScore,
    awayScore: score.awayScore,
  });

  return {
    ...leg,
    result: settled.supported ? settled.result : "VOID",
    actualHomeScore: score.homeScore,
    actualAwayScore: score.awayScore,
  };
}

function finalizeCoupon(
  coupon: LeagueSpecialHistoryCoupon,
  nowIso: string,
): LeagueSpecialHistoryCoupon {
  const settlement = resolveCouponSettlement(
    coupon.legs.map((leg) => ({
      result: leg.result,
      odds: leg.fairOdds && leg.fairOdds > 1 ? leg.fairOdds : 1,
    })),
  );
  return {
    ...coupon,
    result: settlement.result,
    profitUnits: settlement.profitUnits,
    settledAt:
      settlement.result === "PENDING" ? null : coupon.settledAt ?? nowIso,
  };
}

export async function loadLeagueSpecialCouponHistory(): Promise<{
  coupons: LeagueSpecialHistoryCoupon[];
  summary: LeagueSpecialHistorySummary;
}> {
  const file = await readHistoryFile();
  const coupons = [...file.coupons].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
  return { coupons, summary: summarizeLeagueSpecialHistory(coupons) };
}

export async function publishLeagueSpecialCoupons(
  board: LeagueSpecialCouponBoard,
  now = new Date(),
): Promise<{ published: number; duplicatesSkipped: number }> {
  const file = await readHistoryFile();
  const existingSignatures = new Set(
    file.coupons.map((coupon) =>
      [
        coupon.horizon ?? "WEEKLY",
        coupon.leagueApiId,
        ...coupon.legs
          .map((leg) => `${leg.matchId}:${leg.marketKey}:${leg.selection}`)
          .sort(),
      ].join("|"),
    ),
  );

  let published = 0;
  let duplicatesSkipped = 0;
  const dayKey = istanbulDateKey(now);

  for (const coupon of board.coupons) {
    const signature = leagueSpecialCouponSignature(coupon);
    if (existingSignatures.has(signature)) {
      duplicatesSkipped += 1;
      continue;
    }

    const publicationKey = `${dayKey}:LEAGUE_SPECIAL:${coupon.horizon}:${coupon.leagueApiId}:${signature.slice(0, 48)}`;
    if (file.coupons.some((row) => row.publicationKey === publicationKey)) {
      duplicatesSkipped += 1;
      continue;
    }

    const record: LeagueSpecialHistoryCoupon = {
      id: `lsc-${dayKey}-${coupon.horizon}-${coupon.leagueApiId}-${published + 1}`,
      publicationKey,
      horizon: coupon.horizon,
      leagueApiId: coupon.leagueApiId,
      leagueName: coupon.leagueName,
      leagueShortName: coupon.leagueShortName,
      country: coupon.country,
      publishedAt: now.toISOString(),
      settledAt: null,
      windowStart: board.windowStart.toISOString(),
      windowEnd: board.windowEnd.toISOString(),
      averageTrustScore: coupon.averageTrustScore,
      averageProbability: coupon.averageProbability,
      combinedModelProbability: coupon.combinedModelProbability,
      combinedFairOdds: coupon.combinedFairOdds,
      result: "PENDING",
      profitUnits: null,
      legs: coupon.legs.map(toHistoryLeg),
    };

    file.coupons.unshift(record);
    existingSignatures.add(signature);
    published += 1;
  }

  file.coupons = file.coupons.slice(0, MAXIMUM_COUPONS);
  file.updatedAt = now.toISOString();
  file.schemaVersion = SCHEMA_VERSION;
  await writeHistoryFile(file);
  return { published, duplicatesSkipped };
}

export async function settleLeagueSpecialCoupons(
  scores: MatchScoreLookup,
  now = new Date(),
): Promise<{ pendingEvaluated: number; won: number; lost: number; voided: number }> {
  const file = await readHistoryFile();
  const nowIso = now.toISOString();
  let pendingEvaluated = 0;
  let won = 0;
  let lost = 0;
  let voided = 0;

  file.coupons = file.coupons.map((coupon) => {
    if (coupon.result !== "PENDING") return coupon;
    const before = coupon.legs.map((leg) => leg.result).join("|");
    const legs = coupon.legs.map((leg) => settleLeg(leg, scores));
    const next = finalizeCoupon({ ...coupon, legs }, nowIso);
    const after = next.legs.map((leg) => leg.result).join("|");
    if (before !== after || next.result !== coupon.result) {
      pendingEvaluated += 1;
      if (next.result === "WON") won += 1;
      if (next.result === "LOST") lost += 1;
      if (next.result === "VOID") voided += 1;
    }
    return next;
  });

  file.updatedAt = nowIso;
  await writeHistoryFile(file);
  return { pendingEvaluated, won, lost, voided };
}

export function buildScoreLookupFromPredictions(
  predictions: ReadonlyArray<{
    matchId: number;
    finalHomeScore?: number | null;
    finalAwayScore?: number | null;
    settlementStatus?: string;
  }>,
): MatchScoreLookup {
  const lookup: MatchScoreLookup = {};
  for (const prediction of predictions) {
    lookup[prediction.matchId] = {
      homeScore: prediction.finalHomeScore ?? null,
      awayScore: prediction.finalAwayScore ?? null,
      status: prediction.settlementStatus,
    };
  }
  return lookup;
}

export async function enrichScoreLookupFromMatches(
  scores: MatchScoreLookup,
  matchIds: readonly number[],
): Promise<MatchScoreLookup> {
  const missing = [...new Set(matchIds)].filter((matchId) => {
    const row = scores[matchId];
    return (
      !row ||
      row.homeScore == null ||
      row.awayScore == null ||
      !Number.isInteger(row.homeScore) ||
      !Number.isInteger(row.awayScore)
    );
  });
  if (missing.length === 0) return scores;

  try {
    const { prisma } = await import("@/lib/prisma");
    const matches = await prisma.match.findMany({
      where: {
        id: { in: missing },
        status: { in: ["FINISHED", "POSTPONED", "CANCELLED"] },
      },
      select: {
        id: true,
        homeScore: true,
        awayScore: true,
        status: true,
      },
    });
    const next: MatchScoreLookup = { ...scores };
    for (const match of matches) {
      next[match.id] = {
        homeScore: match.homeScore,
        awayScore: match.awayScore,
        status: match.status,
      };
    }
    return next;
  } catch {
    return scores;
  }
}

export async function syncLeagueSpecialCouponHistory(
  board: LeagueSpecialCouponBoard | LeagueSpecialCouponDualBoard,
  scores: MatchScoreLookup,
  now = new Date(),
): Promise<{
  published: number;
  duplicatesSkipped: number;
  pendingEvaluated: number;
  won: number;
  lost: number;
  voided: number;
  history: Awaited<ReturnType<typeof loadLeagueSpecialCouponHistory>>;
}> {
  let published = 0;
  let duplicatesSkipped = 0;
  let pendingEvaluated = 0;
  let won = 0;
  let lost = 0;
  let voided = 0;

  try {
    const boards: LeagueSpecialCouponBoard[] =
      "daily" in board && "weekly" in board
        ? [board.daily, board.weekly]
        : [board];
    for (const next of boards) {
      const publish = await publishLeagueSpecialCoupons(next, now);
      published += publish.published;
      duplicatesSkipped += publish.duplicatesSkipped;
    }

    const pending = await readHistoryFile();
    const pendingMatchIds = pending.coupons
      .filter((coupon) => coupon.result === "PENDING")
      .flatMap((coupon) => coupon.legs.map((leg) => leg.matchId));
    const enriched = await enrichScoreLookupFromMatches(scores, pendingMatchIds);

    const settle = await settleLeagueSpecialCoupons(enriched, now);
    pendingEvaluated = settle.pendingEvaluated;
    won = settle.won;
    lost = settle.lost;
    voided = settle.voided;
  } catch {
    // Read-only hosts (some Netlify instances) may reject writes; UI still loads history.
  }

  const history = await loadLeagueSpecialCouponHistory();
  return {
    published,
    duplicatesSkipped,
    pendingEvaluated,
    won,
    lost,
    voided,
    history,
  };
}
