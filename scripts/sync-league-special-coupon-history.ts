import "dotenv/config";

import {
  buildScoreLookupFromPredictions,
  syncLeagueSpecialCouponHistory,
} from "@/lib/league-special-coupon-history";
import { buildLeagueSpecialCouponDualBoard } from "@/lib/league-special-coupons";
import { loadSpecialListPredictions } from "@/lib/special-list";

async function main() {
  const { predictions } = await loadSpecialListPredictions();
  const board = buildLeagueSpecialCouponDualBoard(predictions);
  const result = await syncLeagueSpecialCouponHistory(
    board,
    buildScoreLookupFromPredictions(predictions),
  );

  console.table({
    Published: result.published,
    "Duplicates skipped": result.duplicatesSkipped,
    "Pending evaluated": result.pendingEvaluated,
    Won: result.won,
    Lost: result.lost,
    Voided: result.voided,
    "History total": result.history.summary.total,
    "Hit rate %": result.history.summary.winRate ?? "—",
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
