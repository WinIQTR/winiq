import { OddsResearchBoardView } from "@/components/odds-research-board";
import { PageShell } from "@/components/page-shell";
import { requireAdmin } from "@/lib/auth-session";
import {
  ODDS_RESEARCH_MARKET_OPTIONS,
  oddsResearchLeagueOptions,
  parseOddsResearchFilters,
  resolveOddsResearchBoard,
} from "@/lib/odds-research-page";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOddsResearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const filters = parseOddsResearchFilters(params);
  const { board, emptyMessage, source } = await resolveOddsResearchBoard({
    filters,
  });

  return (
    <PageShell>
      <OddsResearchBoardView
        board={board}
        title="Oran Araştırması"
        filterAction="/admin/odds-research"
        matchHref={(matchId) => `/admin/members/preview/matches/${matchId}`}
        filters={{
          leagueApiId: filters.leagueApiId != null ? String(filters.leagueApiId) : "",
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
    </PageShell>
  );
}
