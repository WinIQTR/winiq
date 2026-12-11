import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { MemberPredictionsBoard } from "@/components/member-predictions-board";
import { requireMember } from "@/lib/auth-session";
import { collectMarketLineMoveQueries } from "@/lib/market-line-move-queries";
import { loadMarketLineMoves } from "@/lib/market-line-move";
import { marketLineMovesToRecord } from "@/lib/market-line-move-shared";
import { loadMatchLiveBoards } from "@/lib/match-live-board";
import { loadMemberDataFreshnessIso } from "@/lib/member-data-freshness";
import { loadMemberPastPerformance } from "@/lib/member-past-performance";
import { enrichPredictionsWithDeepCompare } from "@/lib/deep-match-compare";
import { loadDashboardPredictionSnapshot } from "@/lib/prediction-dashboard-snapshot";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Dedicated predictions surface with ProphitBet-style odds × probability filters. */
export default async function MemberPredictionsPage({
  searchParams,
}: {
  searchParams?: Promise<{ date?: string }>;
}) {
  const user = await requireMember();
  const query = searchParams ? await searchParams : {};
  const [allPredictions, updatedAtIso, past] = await Promise.all([
    loadDashboardPredictionSnapshot(5_000),
    loadMemberDataFreshnessIso(),
    loadMemberPastPerformance({ matchLimit: 40 }),
  ]);
  const basePredictions = allPredictions
    .slice()
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())
    .slice(0, 2_000);
  const [predictions, lineMoves, liveBoards] = await Promise.all([
    enrichPredictionsWithDeepCompare(basePredictions, { limit: 100 }).catch(
      () => basePredictions,
    ),
    loadMarketLineMoves(collectMarketLineMoveQueries(basePredictions)).then(
      marketLineMovesToRecord,
    ),
    loadMatchLiveBoards(basePredictions.map((item) => item.matchId)),
  ]);

  return (
    <main className={member.shell}>
      <MemberPortalHeader
        plan={user.plan}
        active="home"
        memberName={user.name}
      />
      <div className={member.page}>
        <MemberPredictionsBoard
          predictions={predictions}
          plan={user.plan}
          selectedDate={query.date}
          performance={past.performance}
          updatedAtIso={updatedAtIso ?? undefined}
          lineMoves={lineMoves}
          liveBoards={liveBoards}
        />
      </div>
    </main>
  );
}
