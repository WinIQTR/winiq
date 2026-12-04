import { OddsResearchBoardView } from "@/components/odds-research-board";
import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { requireMember } from "@/lib/auth-session";
import {
  ODDS_RESEARCH_MARKET_OPTIONS,
  loadOddsResearchArchiveSummaries,
  oddsResearchLeagueOptions,
  parseOddsResearchFilters,
  resolveOddsResearchBoard,
} from "@/lib/odds-research-page";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function oneParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | null {
  const value = params[key];
  if (Array.isArray(value)) return value[0]?.trim() || null;
  return value?.trim() || null;
}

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
  const archiveSummaries = await loadOddsResearchArchiveSummaries();
  const archived = oneParam(params, "archived");
  const archiveFlash =
    archived === "1"
      ? "Pano sonuçları arşivlendi (sunucu dosyası + JSON indirilebilir)."
      : archived === "download-only"
        ? "Ortam yazılabilir değil; arşiv kaydı bellekte kaldı — JSON indir ile saklayın."
        : null;

  const exportQuery = new URLSearchParams();
  if (filters.leagueApiId != null) exportQuery.set("league", String(filters.leagueApiId));
  if (filters.dateKey) exportQuery.set("date", filters.dateKey);
  if (filters.teamQuery) exportQuery.set("team", filters.teamQuery);
  if (filters.bookmakerQuery) exportQuery.set("bookmaker", filters.bookmakerQuery);
  if (filters.marketKey) exportQuery.set("market", filters.marketKey);
  if (filters.timeScope) exportQuery.set("scope", filters.timeScope);
  const exportQs = exportQuery.toString();

  return (
    <main className={member.shell}>
      <MemberPortalHeader
        plan={user.plan}
        active="odds-research"
        memberName={user.name}
      />
      <div className={member.page}>
        <OddsResearchBoardView
          board={board}
          title="Oran Araştırması"
          filterAction="/member/odds-research"
          archiveAction="/api/member/odds-research/archive"
          exportAction={`/api/member/odds-research/archive${exportQs ? `?${exportQs}` : ""}`}
          matchHrefBase="/member/matches"
          filters={{
            leagueApiId:
              filters.leagueApiId != null ? String(filters.leagueApiId) : "",
            date: filters.dateKey ?? "",
            team: filters.teamQuery ?? "",
            bookmaker: filters.bookmakerQuery ?? "",
            market: filters.marketKey ?? "",
            scope: filters.timeScope ?? "all",
            watch: oneParam(params, "watch") ?? "kacirma",
            hold: oneParam(params, "hold") ?? "all",
          }}
          leagueOptions={oddsResearchLeagueOptions()}
          marketOptions={[...ODDS_RESEARCH_MARKET_OPTIONS]}
          archiveSummaries={archiveSummaries}
          archiveFlash={archiveFlash}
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
