import type { OddsQuote } from "@/modules/odds-research/types";

import type {
  OddsApiMockFixtureFile,
  OddsApiSnapshotItem,
} from "./types";

/** Stable numeric id from bookmaker key for leave-one-out compare. */
export function bookmakerIdFromKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  const id = Math.abs(hash) % 90_000;
  return id + 1000;
}

function selectionKeyFor(item: OddsApiSnapshotItem): string {
  const side = (item.side ?? item.selection_name)
    .toLocaleLowerCase("en-US")
    .replace(/\s+/g, "_");
  if (item.market_key === "moneyline" || item.market_key === "match_result") {
    if (side.includes("home") || side === "1") return "match_result_home";
    if (side.includes("draw") || side === "x" || side === "0") {
      return "match_result_draw";
    }
    if (side.includes("away") || side === "2") return "match_result_away";
  }
  if (item.market_key === "total" || item.market_key === "total_goals") {
    if (side.includes("over") || side.includes("üst") || side.includes("ust")) {
      return "over";
    }
    if (side.includes("under") || side.includes("alt")) return "under";
  }
  return side || item.id;
}

function marketKeyFor(item: OddsApiSnapshotItem): string {
  if (item.market_key === "moneyline") return "match_result";
  if (item.market_key === "total") return "total_goals";
  return item.market_key;
}

/**
 * Map OpenAPI-shaped mock snapshot → WinIQ OddsQuote[] for research compare.
 */
export function mockFixtureToOddsQuotes(
  fixture: OddsApiMockFixtureFile,
  capturedAt = new Date(fixture.snapshot.as_of_ts_ms),
): OddsQuote[] {
  const matchId = fixture.meta.winiqMatchId;
  const sourceUpdatedAt = new Date(fixture.snapshot.as_of_ts_ms);

  return fixture.snapshot.items
    .filter((item) => item.is_available !== false && item.odds > 1)
    .map((item) => {
      const marketKey = marketKeyFor(item);
      const selectionKey = selectionKeyFor(item);
      return {
        matchId,
        marketKey,
        marketName: marketKey,
        selectionKey,
        selectionName: item.selection_name,
        line: item.line ?? null,
        bookmakerId: bookmakerIdFromKey(item.bookmaker),
        bookmakerName: item.bookmaker,
        bookmakerApiId: null,
        decimalOdds: item.odds,
        source: "ODDS_API_MOCK",
        sourceUpdatedAt,
        capturedAt,
      } satisfies OddsQuote;
    });
}
