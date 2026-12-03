import { ACTIVE_COMPETITIONS } from "@/config/competitions";
import {
  emptyBoardMessage,
  filterOddsResearchRows,
  listOddsResearchArchives,
  loadOddsResearchBoard,
  readOddsResearchSnapshot,
  type OddsResearchArchiveEntry,
  type OddsResearchBoard,
  type OddsResearchBoardFilters,
  type OddsResearchTimeScope,
} from "@/modules/odds-research";

export const ODDS_RESEARCH_MARKET_OPTIONS = [
  { key: "match_result", name: "Maç sonucu (1X2)" },
  { key: "double_chance", name: "Çifte şans" },
  { key: "total_goals_2_5", name: "Toplam gol" },
  { key: "btts", name: "Karşılıklı gol" },
  { key: "draw_no_bet", name: "Beraberlikte iade" },
] as const;

export function parseOddsResearchFilters(
  params: Record<string, string | string[] | undefined>,
): OddsResearchBoardFilters {
  const one = (key: string): string | null => {
    const value = params[key];
    if (Array.isArray(value)) return value[0]?.trim() || null;
    return value?.trim() || null;
  };

  const leagueRaw = one("league");
  const leagueApiId = leagueRaw ? Number.parseInt(leagueRaw, 10) : null;
  const scopeRaw = one("scope");
  const timeScope: OddsResearchTimeScope | null =
    scopeRaw === "past" || scopeRaw === "all" || scopeRaw === "future"
      ? scopeRaw
      : null;

  return {
    leagueApiId:
      leagueApiId != null && Number.isInteger(leagueApiId) ? leagueApiId : null,
    dateKey: one("date"),
    teamQuery: one("team"),
    bookmakerQuery: one("bookmaker"),
    marketKey: one("market"),
    timeScope,
  };
}

export async function resolveOddsResearchBoard(options: {
  filters: OddsResearchBoardFilters;
  preferSnapshot?: boolean;
}): Promise<{
  board: OddsResearchBoard;
  emptyMessage: string | null;
  source: "live" | "snapshot";
}> {
  const filters: OddsResearchBoardFilters = {
    ...options.filters,
    timeScope: options.filters.timeScope ?? "future",
  };

  if (options.preferSnapshot !== false) {
    const snapshot = await readOddsResearchSnapshot();
    if (snapshot && snapshot.rows.length) {
      const filtered = {
        ...snapshot,
        rows: filterOddsResearchRows(snapshot.rows, filters),
      };
      return {
        board: filtered,
        emptyMessage: emptyBoardMessage(filtered),
        source: "snapshot",
      };
    }
  }

  const board = await loadOddsResearchBoard({ filters });
  return {
    board,
    emptyMessage: emptyBoardMessage(board),
    source: "live",
  };
}

export function oddsResearchLeagueOptions() {
  return ACTIVE_COMPETITIONS.map((league) => ({
    apiId: league.apiId,
    name: league.name,
  }));
}

export async function loadOddsResearchArchiveSummaries(): Promise<
  Array<Pick<OddsResearchArchiveEntry, "id" | "archivedAt" | "note" | "rowCount">>
> {
  const entries = await listOddsResearchArchives();
  return entries.slice(0, 8).map((entry) => ({
    id: entry.id,
    archivedAt: entry.archivedAt,
    note: entry.note,
    rowCount: entry.rowCount,
  }));
}
