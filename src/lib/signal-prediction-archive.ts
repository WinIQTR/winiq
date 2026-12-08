import { createHash } from "node:crypto";

import { loadDashboardPredictions } from "@/lib/prediction-dashboard";
import { prisma } from "@/lib/prisma";
import {
  generateSignalMatchPrediction,
  SIGNAL_ENGINE_NAME,
  SIGNAL_MODEL_VERSION,
  type SignalMarketPick,
  type SignalMatchPrediction,
} from "@/modules/signal-engine";

const MAXIMUM_SIGNAL_PUBLISH_MATCHES = 120;
const SIGNAL_CONCURRENCY = 4;

export type SignalPublicationSummary = {
  matchesEvaluated: number;
  picksConsidered: number;
  published: number;
  duplicatesSkipped: number;
  kickoffSkipped: number;
  sampleGateSkipped: number;
};

function createFingerprint(options: {
  matchId: number;
  marketKey: string;
  selection: string;
  probability: number;
  modelVersion: string;
}): string {
  return createHash("sha256").update(JSON.stringify(options)).digest("hex");
}

function rankSignalPicks(signal: SignalMatchPrediction): SignalMarketPick[] {
  const oneXTwo = signal.markets.oneXTwo
    .filter((pick) => pick.selection !== "DRAW")
    .sort((a, b) => b.probability - a.probability);

  const overUnder = [...signal.markets.overUnder25].sort(
    (a, b) => b.probability - a.probability,
  );
  const btts = [...signal.markets.btts].sort(
    (a, b) => b.probability - a.probability,
  );

  const picks: SignalMarketPick[] = [];
  if (oneXTwo[0]) picks.push(oneXTwo[0]);
  if (overUnder[0]) picks.push(overUnder[0]);
  if (btts[0]) picks.push(btts[0]);
  return picks;
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  async function run(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index]!);
    }
  }

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => run(),
  );
  await Promise.all(runners);
  return results;
}

/**
 * Parallel Signal tip stream. Distinct modelVersion so Classic SmartPickHistory
 * rows stay the publish/default path. Does not change Selection Policy V2.
 */
export async function publishSignalPredictions(
  now = new Date(),
): Promise<SignalPublicationSummary> {
  const classicPredictions = await loadDashboardPredictions(
    MAXIMUM_SIGNAL_PUBLISH_MATCHES,
  );

  let picksConsidered = 0;
  let published = 0;
  let duplicatesSkipped = 0;
  let kickoffSkipped = 0;
  let sampleGateSkipped = 0;

  const upcoming = classicPredictions.filter((prediction) => {
    if (prediction.kickoffAt.getTime() <= now.getTime()) {
      kickoffSkipped += 1;
      return false;
    }
    return true;
  });

  const signalResults = await mapWithConcurrency(
    upcoming,
    SIGNAL_CONCURRENCY,
    async (prediction) => {
      try {
        const signal = await generateSignalMatchPrediction({
          matchId: prediction.matchId,
        });
        return { prediction, signal, error: null as string | null };
      } catch (error) {
        return {
          prediction,
          signal: null,
          error: error instanceof Error ? error.message : "unknown",
        };
      }
    },
  );

  for (const item of signalResults) {
    if (!item.signal) continue;

    if (item.signal.blend.gates.publishWatch) {
      sampleGateSkipped += 1;
      continue;
    }

    const modelVersion = [
      SIGNAL_MODEL_VERSION,
      item.signal.architecture,
      `kickoff-${item.prediction.kickoffAt.toISOString()}`,
    ].join("+");

    const picks = rankSignalPicks(item.signal);
    const rows = picks.map((pick, index) => {
      picksConsidered += 1;
      return {
        matchId: item.prediction.matchId,
        leagueApiId: item.prediction.leagueApiId,
        leagueName: item.prediction.leagueName,
        kickoffAt: item.prediction.kickoffAt,
        homeTeam: item.prediction.homeTeam,
        awayTeam: item.prediction.awayTeam,
        marketKey: pick.key,
        category: pick.category,
        market: pick.market,
        selection: pick.selection,
        probability: pick.probability,
        fairOdds: pick.fairOdds,
        marketOdds: null,
        reliabilityScore: item.signal!.blend.score * 100,
        pickScore: pick.probability,
        dataQualityScore: item.prediction.dataQualityScore,
        tier: item.signal!.blend.gates.samplePass ? "HIGH" : "LOW",
        historicalHitRate: null,
        historicalSamples: 0,
        thresholdHitRate: null,
        thresholdSamples: 0,
        result: "PENDING" as const,
        rank: index + 1,
        modelName: SIGNAL_ENGINE_NAME,
        modelVersion,
        publishedAt: now,
        publicationFingerprint: createFingerprint({
          matchId: item.prediction.matchId,
          marketKey: pick.key,
          selection: pick.selection,
          probability: pick.probability,
          modelVersion,
        }),
      };
    });

    if (rows.length === 0) continue;

    const result = await prisma.smartPickHistory.createMany({
      data: rows,
      skipDuplicates: true,
    });
    published += result.count;
    duplicatesSkipped += rows.length - result.count;
  }

  return {
    matchesEvaluated: upcoming.length,
    picksConsidered,
    published,
    duplicatesSkipped,
    kickoffSkipped,
    sampleGateSkipped,
  };
}
