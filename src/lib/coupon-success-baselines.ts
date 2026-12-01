import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const COUPON_SUCCESS_BASELINES_PATH = join(
  /* turbopackIgnore: true */ process.cwd(),
  "data",
  "coupon-success-baselines.json",
);

export type CouponSuccessMetricBlock = {
  total: number;
  pending: number;
  settled: number;
  won: number;
  lost: number;
  voided: number;
  winRatePct: number | null;
};

export type CouponSuccessSnapshot = {
  id: string;
  labelTr: string;
  capturedAt: string;
  lockedDateKey: string;
  headlineWinRatePct: number | null;
  headlineScopeTr: string;
  sources: {
    smartCoupons: {
      overall: CouponSuccessMetricBlock;
      twoLeg: CouponSuccessMetricBlock;
      safeOverall: CouponSuccessMetricBlock;
      safeTwoLeg: CouponSuccessMetricBlock;
      byBand: Array<{
        band: string;
        winRatePct: number | null;
        won: number;
        lost: number;
        settled: number;
        total: number;
      }>;
    };
    leagueSpecial: {
      overall: CouponSuccessMetricBlock;
    };
  };
};

export type CouponSuccessBaselinesFile = {
  schemaVersion: number;
  lockedDateKey: string;
  lockedLabelTr: string;
  lockedAt: string;
  timezone: string;
  noteTr: string;
  snapshots: CouponSuccessSnapshot[];
};

export async function loadCouponSuccessBaselines(): Promise<CouponSuccessBaselinesFile | null> {
  try {
    const raw = await readFile(COUPON_SUCCESS_BASELINES_PATH, "utf8");
    const parsed = JSON.parse(raw) as CouponSuccessBaselinesFile;
    if (!parsed?.snapshots || !Array.isArray(parsed.snapshots)) return null;
    return parsed;
  } catch {
    return null;
  }
}
