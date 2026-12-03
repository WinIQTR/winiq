import { OddsResearchBoardView } from "@/components/odds-research-board";
import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { requireMember } from "@/lib/auth-session";
import {
  ODDS_RESEARCH_MARKET_OPTIONS,
  oddsResearchLeagueOptions,
  parseOddsResearchFilters,
  resolveOddsResearchBoard,
} from "@/lib/odds-research-page";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MemberOddsResearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireMember();
  const params = await searchParams;
  const filters = parseOddsResearchFilters(params);
  const { board, emptyMessage, source } = await resolveOddsResearchBoard({
    filters,
  });

  return (
    <main className={member.shell}>
      <MemberPortalHeader plan={user.plan} active="value" memberName={user.name} />
      <div className={member.page}>
        <OddsResearchBoardView
          board={board}
          title="Oran Araştırması"
          filterAction="/member/odds-research"
          matchHref={(matchId) => `/member/matches/${matchId}`}
          filters={{
            leagueApiId:
              filters.leagueApiId != null ? String(filters.leagueApiId) : "",
            date: filters.dateKey ?? "",
            team: filters.teamQuery ?? "",
            bookmaker: filters.bookmakerQuery ?? "",
            market: filters.marketKey ?? "",
          }}
          leagueOptions={oddsResearchLeagueOptions()}
          marketOptions={[...ODDS_RESEARCH_MARKET_OPTIONS]}
          emptyMessage={
            emptyMessage
              ? `${emptyMessage}${source === "snapshot" ? " (önbellek)" : ""}`
              : null
          }
        />
      </div>
    </main>
  );
}
