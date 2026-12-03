import { round } from "./normalize";
import type { OddsMovementPoint, OddsMovementSummary, OddsQuote } from "./types";

function toPoint(quote: OddsQuote): OddsMovementPoint {
  return {
    decimalOdds: quote.decimalOdds,
    at: quote.sourceUpdatedAt,
    bookmakerId: quote.bookmakerId,
    bookmakerName: quote.bookmakerName,
  };
}

/**
 * Open / last / pre-kickoff last for a comparable series.
 * Does not merge non-comparable bookmaker streams into one fake series —
 * when bookmakerId is set, only that book’s points are used; otherwise
 * best-available timestamp extremes across the bucket.
 */
export function summarizeOddsMovement(options: {
  quotes: readonly OddsQuote[];
  kickoffAt: Date;
  bookmakerId?: number | null;
}): OddsMovementSummary {
  const filtered = options.quotes
    .filter((quote) => quote.decimalOdds > 1)
    .filter((quote) =>
      options.bookmakerId == null
        ? true
        : quote.bookmakerId === options.bookmakerId,
    )
    .slice()
    .sort(
      (a, b) => a.sourceUpdatedAt.getTime() - b.sourceUpdatedAt.getTime(),
    );

  if (!filtered.length) {
    return {
      open: null,
      last: null,
      preKickoffLast: null,
      changePctOpenToLast: null,
    };
  }

  const open = toPoint(filtered[0]);
  const last = toPoint(filtered[filtered.length - 1]);

  const preKickoffQuotes = filtered.filter(
    (quote) => quote.sourceUpdatedAt.getTime() <= options.kickoffAt.getTime(),
  );
  const preKickoffLast = preKickoffQuotes.length
    ? toPoint(preKickoffQuotes[preKickoffQuotes.length - 1])
    : null;

  const changePctOpenToLast =
    open && last && open.decimalOdds > 0
      ? round(((last.decimalOdds - open.decimalOdds) / open.decimalOdds) * 100, 4)
      : null;

  return { open, last, preKickoffLast, changePctOpenToLast };
}
