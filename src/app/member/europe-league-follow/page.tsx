import { Suspense } from "react";

import { EuropeLeagueFollowBoard } from "@/components/europe-league-follow-board";
import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { requireMember } from "@/lib/auth-session";
import {
  europeCupLabel,
  loadEuropeCupContext,
} from "@/lib/europe-cup-context";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageProps = {
  searchParams: Promise<{ team?: string }>;
};

export default async function MemberEuropeLeagueFollowPage({
  searchParams,
}: PageProps) {
  const user = await requireMember();
  const params = await searchParams;
  const bundle = await loadEuropeCupContext(ACTIVE_SEASON_YEAR);

  const rows = bundle.postEuropeRows.map((row) => ({
    ...row,
    europeKickoffAt: row.europeKickoffAt.toISOString(),
    leagueKickoffAt: row.leagueKickoffAt.toISOString(),
  }));

  const detailRows = bundle.postEuropeDetailRows.map((row) => ({
    ...row,
    europeKickoffAt: row.europeKickoffAt.toISOString(),
    leagueKickoffAt: row.leagueKickoffAt.toISOString(),
  }));

  const teams = Object.values(bundle.byTeamId)
    .map((profile) => ({
      teamId: profile.teamId,
      teamName: profile.teamName,
      cups: profile.cups.map((cup) => europeCupLabel(cup.code, "tr")),
    }))
    .sort((left, right) => left.teamName.localeCompare(right.teamName, "tr"));

  const requestedTeamId = Number.parseInt(params.team ?? "", 10);
  const selectedTeamId =
    Number.isFinite(requestedTeamId) &&
    teams.some((team) => team.teamId === requestedTeamId)
      ? requestedTeamId
      : null;

  return (
    <main className={member.shell}>
      <MemberPortalHeader
        plan={user.plan}
        active="europe-league-follow"
        memberName={user.name}
      />
      <div className={member.page}>
        <Suspense fallback={null}>
          <EuropeLeagueFollowBoard
            seasonYear={bundle.seasonYear}
            summary={bundle.summary}
            rows={rows}
            detailRows={detailRows}
            teams={teams}
            selectedTeamId={selectedTeamId}
            matchPathPrefix="/member/matches"
          />
        </Suspense>
      </div>
    </main>
  );
}
