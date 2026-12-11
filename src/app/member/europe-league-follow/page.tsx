import { EuropeLeagueFollowBoard } from "@/components/europe-league-follow-board";
import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { requireMember } from "@/lib/auth-session";
import { loadEuropeCupContext } from "@/lib/europe-cup-context";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MemberEuropeLeagueFollowPage() {
  const user = await requireMember();
  const bundle = await loadEuropeCupContext(ACTIVE_SEASON_YEAR);

  const rows = bundle.postEuropeRows.map((row) => ({
    ...row,
    europeKickoffAt: row.europeKickoffAt.toISOString(),
    leagueKickoffAt: row.leagueKickoffAt.toISOString(),
  }));

  return (
    <main className={member.shell}>
      <MemberPortalHeader
        plan={user.plan}
        active="europe-league-follow"
        memberName={user.name}
      />
      <div className={member.page}>
        <EuropeLeagueFollowBoard
          seasonYear={bundle.seasonYear}
          summary={bundle.summary}
          rows={rows}
          matchPathPrefix="/member/matches"
        />
      </div>
    </main>
  );
}
