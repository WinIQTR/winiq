import { unstable_cache } from "next/cache";

import {
  MEMBER_ODDS_BAND_DEFS,
  mapPublishedOddsToBandKey,
  resolvePublishedSelectionOdds,
} from "@/lib/member-odds-bands";
import { mapSmartPickTierToBand } from "@/lib/member-past-performance";
import { prisma } from "@/lib/prisma";

export type PublicTrackBand = {
  key: string;
  label: string;
  wins: number;
  losses: number;
  voids: number;
  samples: number;
  rate: number | null;
};

export type PublicTrackRecordSummary = {
  generatedAtIso: string;
  /** WON + LOST (voids excluded from hit rate). */
  evaluated: number;
  wins: number;
  losses: number;
  voids: number;
  hitRate: number | null;
  strength: PublicTrackBand[];
  oddsBands: PublicTrackBand[];
  oddsMissing: number;
};

function rateOf(wins: number, losses: number): number | null {
  const samples = wins + losses;
  return samples > 0 ? (wins / samples) * 100 : null;
}

function bandOf(
  key: string,
  label: string,
  wins: number,
  losses: number,
  voids: number,
): PublicTrackBand {
  return {
    key,
    label,
    wins,
    losses,
    voids,
    samples: wins + losses,
    rate: rateOf(wins, losses),
  };
}

/**
 * Aggregate-only ÖZET: no match-list joins, no 400-row nested scan.
 * Cached briefly so public /sonuc does not hit Neon on every request.
 */
async function computePublicTrackRecordSummary(): Promise<PublicTrackRecordSummary> {
  const settledRows = await prisma.smartPickHistory.findMany({
    where: { result: { in: ["WON", "LOST", "VOID"] } },
    select: {
      tier: true,
      result: true,
      fairOdds: true,
      marketOdds: true,
    },
  });

  const strengthBuckets = {
    strong: { wins: 0, losses: 0, voids: 0 },
    medium: { wins: 0, losses: 0, voids: 0 },
    weak: { wins: 0, losses: 0, voids: 0 },
  };
  const oddsBuckets = new Map<string, { wins: number; losses: number; voids: number }>();
  for (const def of MEMBER_ODDS_BAND_DEFS) {
    oddsBuckets.set(def.key, { wins: 0, losses: 0, voids: 0 });
  }
  let oddsMissing = 0;

  for (const row of settledRows) {
    const strength = mapSmartPickTierToBand(row.tier);
    if (row.result === "WON") strengthBuckets[strength].wins += 1;
    else if (row.result === "LOST") strengthBuckets[strength].losses += 1;
    else strengthBuckets[strength].voids += 1;

    const odds = resolvePublishedSelectionOdds({
      fairOdds: row.fairOdds,
      marketOdds: row.marketOdds,
    });
    const settledDecided = row.result === "WON" || row.result === "LOST";
    if (odds == null || odds < 1.1) {
      if (settledDecided) oddsMissing += 1;
      continue;
    }
    const oddsKey = mapPublishedOddsToBandKey(odds);
    if (!oddsKey) {
      if (settledDecided) oddsMissing += 1;
      continue;
    }
    const bucket = oddsBuckets.get(oddsKey);
    if (!bucket) continue;
    if (row.result === "WON") bucket.wins += 1;
    else if (row.result === "LOST") bucket.losses += 1;
    else bucket.voids += 1;
  }

  const strength: PublicTrackBand[] = [
    bandOf(
      "strong",
      "Güçlü",
      strengthBuckets.strong.wins,
      strengthBuckets.strong.losses,
      strengthBuckets.strong.voids,
    ),
    bandOf(
      "medium",
      "Orta",
      strengthBuckets.medium.wins,
      strengthBuckets.medium.losses,
      strengthBuckets.medium.voids,
    ),
    bandOf(
      "weak",
      "Zayıf",
      strengthBuckets.weak.wins,
      strengthBuckets.weak.losses,
      strengthBuckets.weak.voids,
    ),
  ];

  const oddsBands: PublicTrackBand[] = MEMBER_ODDS_BAND_DEFS.map((def) => {
    const bucket = oddsBuckets.get(def.key) ?? { wins: 0, losses: 0, voids: 0 };
    return bandOf(def.key, def.label, bucket.wins, bucket.losses, bucket.voids);
  });

  const wins = strength.reduce((sum, band) => sum + band.wins, 0);
  const losses = strength.reduce((sum, band) => sum + band.losses, 0);
  const voids = strength.reduce((sum, band) => sum + band.voids, 0);
  const evaluated = wins + losses;

  return {
    generatedAtIso: new Date().toISOString(),
    evaluated,
    wins,
    losses,
    voids,
    hitRate: rateOf(wins, losses),
    strength,
    oddsBands,
    oddsMissing,
  };
}

const loadCachedPublicTrackRecordSummary = unstable_cache(
  computePublicTrackRecordSummary,
  ["public-track-record-summary-v1"],
  { revalidate: 120 },
);

/**
 * Login-free ÖZET for sales/trust. Aggregates settled SmartPickHistory;
 * does not expose per-match picks (those stay behind membership).
 */
export async function loadPublicTrackRecordSummary(): Promise<PublicTrackRecordSummary> {
  return loadCachedPublicTrackRecordSummary();
}
