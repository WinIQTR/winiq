import { MemberSmartDashboard } from "@/components/member-smart-dashboard";
import { requireMember } from "@/lib/auth-session";
import { collectMarketLineMoveQueries } from "@/lib/market-line-move-queries";
import { loadMarketLineMoves } from "@/lib/market-line-move";
import { marketLineMovesToRecord } from "@/lib/market-line-move-shared";
import { loadMatchLiveBoards } from "@/lib/match-live-board";
import { loadMemberDataFreshnessIso } from "@/lib/member-data-freshness";
import { loadMemberPastPerformance } from "@/lib/member-past-performance";
import { buildMemberV2Desk } from "@/lib/member-v2-desk";
import { loadDashboardPredictionSnapshot } from "@/lib/prediction-dashboard-snapshot";
import type { ProductionDashboardPrediction } from "@/lib/prediction-dashboard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const TZ = "Europe/Istanbul";
/** Keep dashboard props near upcoming/live days — avoid shipping the full archive. */
const MEMBER_HOME_LOOKBACK_MS = 36 * 60 * 60 * 1000;
const MEMBER_HOME_LOOKAHEAD_MS = 10 * 24 * 60 * 60 * 1000;
const MEMBER_HOME_LINE_MOVE_LIMIT = 40;

function istanbulDayKey(value: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

function filterMemberHomePredictions(
  predictions: ProductionDashboardPrediction[],
  selectedDate: string | undefined,
  now = new Date(),
): ProductionDashboardPrediction[] {
  const selected =
    selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
      ? selectedDate
      : istanbulDayKey(now);
  const windowStart = now.getTime() - MEMBER_HOME_LOOKBACK_MS;
  const windowEnd = now.getTime() + MEMBER_HOME_LOOKAHEAD_MS;

  return predictions
    .filter((item) => {
      const kick = item.kickoffAt.getTime();
      if (istanbulDayKey(item.kickoffAt) === selected) return true;
      return kick >= windowStart && kick <= windowEnd;
    })
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())
    .slice(0, 500);
}

export default async function MemberPage({
  searchParams,
}: {
  searchParams?: Promise<{ date?: string }>;
}) {
  const user = await requireMember();
  const query = searchParams ? await searchParams : {};
  const [allPredictions, updatedAtIso, past] = await Promise.all([
    loadDashboardPredictionSnapshot(5_000, { enrichStreaks: false }),
    loadMemberDataFreshnessIso(),
    // Summary path: no 400-row nested match/stats join on the critical path.
    loadMemberPastPerformance({ matchLimit: 40, includeMatchDetails: false }),
  ]);
  const predictions = filterMemberHomePredictions(allPredictions, query.date);
  const liveBoardIds = predictions.map((item) => item.matchId);
  const lineMoveQueries = collectMarketLineMoveQueries(predictions).slice(
    0,
    MEMBER_HOME_LINE_MOVE_LIMIT,
  );

  // Deep-compare enrich deferred off member home (match detail still loads it).
  const [lineMoves, liveBoards] = await Promise.all([
    loadMarketLineMoves(lineMoveQueries).then(marketLineMovesToRecord).catch(
      () => ({}),
    ),
    loadMatchLiveBoards(liveBoardIds),
  ]);
  const v2Desk = buildMemberV2Desk({
    predictions,
    lineMoves,
    matchPathPrefix: "/member/matches",
    recentResults: past.v2.recentResults,
    loggedBeforeKickoffPct: past.v2.loggedBeforeKickoffPct,
    homeBaselineHitRate: past.v2.homeBaselineHitRate,
  });

  return (
    <MemberSmartDashboard
      name={user.name}
      plan={user.plan}
      predictions={predictions}
      selectedDate={query.date}
      performance={past.performance}
      updatedAtIso={updatedAtIso ?? undefined}
      lineMoves={lineMoves}
      liveBoards={liveBoards}
      v2Desk={v2Desk}
    />
  );
}
