import { ACTIVE_COMPETITIONS } from "@/config/competitions";
import {
  emptyBoardMessage,
  filterOddsResearchRows,
  loadOddsResearchBoard,
  readOddsResearchSnapshot,
  type OddsResearchBoard,
  type OddsResearchBoardFilters,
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

  return {
    leagueApiId:
      leagueApiId != null && Number.isInteger(leagueApiId) ? leagueApiId : null,
    dateKey: one("date"),
    teamQuery: one("team"),
    bookmakerQuery: one("bookmaker"),
    marketKey: one("market"),
  };
}

export async function resolveOddsResearchBoard(options: {
  filters: OddsResearchBoardFilters;
  preferSnapshot?: boolean;
}): Promise<{ board: OddsResearchBoard; emptyMessage: string | null; source: "live" | "snapshot" }> {
  if (options.preferSnapshot !== false) {
    const snapshot = await readOddsResearchSnapshot();
    if (snapshot && snapshot.rows.length) {
      const filtered = {
        ...snapshot,
        rows: filterOddsResearchRows(snapshot.rows, options.filters),
      };
      return {
        board: filtered,
        emptyMessage: emptyBoardMessage(filtered),
        source: "snapshot",
      };
    }
  }

  const board = await loadOddsResearchBoard({ filters: options.filters });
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
