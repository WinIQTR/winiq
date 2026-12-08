import { AdminPageHeader } from "@/components/admin-ui";
import { OddsResearchBoardView } from "@/components/odds-research-board";
import { PageShell } from "@/components/page-shell";
import { requireAdmin } from "@/lib/auth-session";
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
    <PageShell>
      <AdminPageHeader
        eyebrow="ORAN · ARAŞTIRMA"
        title="Oran Araştırması"
        subtitle="Lig, tarih ve pazar filtreleriyle oran sapması ve kaçırma vurguları."
      />
      <OddsResearchBoardView
        board={board}
        title="Oran Araştırması"
        filterAction="/admin/odds-research"
        archiveAction="/api/admin/odds-research/archive"
        exportAction={`/api/admin/odds-research/archive${exportQs ? `?${exportQs}` : ""}`}
        matchHrefBase="/admin/members/preview/matches"
        filters={{
          leagueApiId: filters.leagueApiId != null ? String(filters.leagueApiId) : "",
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
    </PageShell>
  );
}
