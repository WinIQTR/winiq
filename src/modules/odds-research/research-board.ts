import {
  filterOddsResearchRowsByTimeScope,
  sortOddsResearchRowsByDeviation,
} from "./board-view";
import {
  INSUFFICIENT_BOOKS_MESSAGE,
  NO_COVERAGE_MESSAGE,
  STALE_MESSAGE,
  resolveOddsResearchConfig,
} from "./config";
import {
  compareBookmakerToMarket,
  groupComparableQuotes,
  median,
  pickStrongestDeviation,
} from "./compare";
import {
  evaluateResearchFreshness,
  latestQuoteTime,
  quotesAreComparable,
} from "./freshness";
import { loadMatchMetaForResearch, loadStoredOddsQuotes } from "./load-quotes";
import { summarizeOddsMovement } from "./movement";
import { comparisonKey, round } from "./normalize";
import { detectTheoreticalOneXTwoArb } from "./theoretical-arb";
import type {
  OddsQuote,
  OddsResearchBoard,
  OddsResearchBoardFilters,
  OddsResearchConfig,
  OddsResearchRow,
  OddsResearchTimeScope,
} from "./types";

/** Default: all upcoming kickoffs with stored odds (not “this week only”). */
export const DEFAULT_ODDS_RESEARCH_DAYS_AHEAD = 60;

function istanbulDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function buildRowFromBucket(options: {
  key: string;
  quotes: OddsQuote[];
  meta: {
    matchId: number;
    leagueName: string;
    leagueApiId: number;
    homeTeam: string;
    awayTeam: string;
    kickoffAt: Date;
  };
  config: OddsResearchConfig;
  now: Date;
}): OddsResearchRow {
  const { quotes, meta, config, now } = options;
  const sample = quotes[0];
  const lastUpdateAt = latestQuoteTime(quotes);
  const comparable = quotesAreComparable(quotes, config.comparableWindowMs);

  const freshness = lastUpdateAt
    ? evaluateResearchFreshness({
        now,
        kickoffAt: meta.kickoffAt,
        sourceUpdatedAt: lastUpdateAt,
        capturedAt: quotes.reduce((latest, quote) =>
          quote.capturedAt.getTime() > latest.getTime()
            ? quote.capturedAt
            : latest,
          quotes[0].capturedAt,
        ),
        maximumCaptureAgeMinutes: config.maximumCaptureAgeMinutes,
      })
    : null;

  const uniqueBooks = new Set(quotes.map((quote) => quote.bookmakerId));
  const bookmakerCount = uniqueBooks.size;
  const oddsValues = quotes.map((quote) => quote.decimalOdds);
  const marketMedian = oddsValues.length ? round(median(oddsValues), 4) : null;
  const bestQuote = quotes.reduce((best, quote) =>
    quote.decimalOdds > best.decimalOdds ? quote : best,
  );
  const bestOdds = bestQuote.decimalOdds;
  const bestVsMedianPct =
    marketMedian && marketMedian > 0
      ? round(((bestOdds - marketMedian) / marketMedian) * 100, 4)
      : null;

  const movement = summarizeOddsMovement({
    quotes,
    kickoffAt: meta.kickoffAt,
  });

  if (!comparable || bookmakerCount < config.minBookmakers) {
    return {
      matchId: meta.matchId,
      leagueName: meta.leagueName,
      leagueApiId: meta.leagueApiId,
      homeTeam: meta.homeTeam,
      awayTeam: meta.awayTeam,
      kickoffAt: meta.kickoffAt,
      marketKey: sample.marketKey,
      marketName: sample.marketName,
      selectionKey: sample.selectionKey,
      selectionName: sample.selectionName,
      line: sample.line,
      bestOdds,
      bestBookmakerName: bestQuote.bookmakerName,
      bestBookmakerApiId: bestQuote.bookmakerApiId ?? null,
      marketMedian,
      bestVsMedianPct,
      bookmakerCount,
      oranSapmasi: null,
      teorikArbitraj: null,
      movement,
      lastUpdateAt,
      freshness,
      status: "insufficient",
      statusMessage: INSUFFICIENT_BOOKS_MESSAGE,
      quotes,
    };
  }

  if (freshness && !freshness.isFresh) {
    return {
      matchId: meta.matchId,
      leagueName: meta.leagueName,
      leagueApiId: meta.leagueApiId,
      homeTeam: meta.homeTeam,
      awayTeam: meta.awayTeam,
      kickoffAt: meta.kickoffAt,
      marketKey: sample.marketKey,
      marketName: sample.marketName,
      selectionKey: sample.selectionKey,
      selectionName: sample.selectionName,
      line: sample.line,
      bestOdds,
      bestBookmakerName: bestQuote.bookmakerName,
      bestBookmakerApiId: bestQuote.bookmakerApiId ?? null,
      marketMedian,
      bestVsMedianPct,
      bookmakerCount,
      oranSapmasi: null,
      teorikArbitraj: null,
      movement,
      lastUpdateAt,
      freshness,
      status: "stale",
      statusMessage: STALE_MESSAGE,
      quotes,
    };
  }

  const deviationSignals = quotes.map((subject) =>
    compareBookmakerToMarket(subject, quotes, config),
  );
  const oranSapmasi = pickStrongestDeviation(deviationSignals);

  const teorikArbitraj =
    sample.marketKey === "match_result"
      ? detectTheoreticalOneXTwoArb({
          matchId: meta.matchId,
          marketKey: sample.marketKey,
          quotes,
          allLegsFresh: Boolean(freshness?.isFresh),
        })
      : null;

  return {
    matchId: meta.matchId,
    leagueName: meta.leagueName,
    leagueApiId: meta.leagueApiId,
    homeTeam: meta.homeTeam,
    awayTeam: meta.awayTeam,
    kickoffAt: meta.kickoffAt,
    marketKey: sample.marketKey,
    marketName: sample.marketName,
    selectionKey: sample.selectionKey,
    selectionName: sample.selectionName,
    line: sample.line,
    bestOdds,
    bestBookmakerName: bestQuote.bookmakerName,
    bestBookmakerApiId: bestQuote.bookmakerApiId ?? null,
    marketMedian,
    bestVsMedianPct,
    bookmakerCount,
    oranSapmasi,
    teorikArbitraj,
    movement,
    lastUpdateAt,
    freshness,
    status: "ok",
    statusMessage: null,
    quotes,
  };
}

export function buildOddsResearchRows(options: {
  quotes: OddsQuote[];
  metaByMatchId: Map<
    number,
    {
      matchId: number;
      leagueName: string;
      leagueApiId: number;
      homeTeam: string;
      awayTeam: string;
      kickoffAt: Date;
    }
  >;
  config?: Partial<OddsResearchConfig>;
  now?: Date;
}): OddsResearchRow[] {
  const config = resolveOddsResearchConfig(options.config);
  const now = options.now ?? new Date();
  const groups = groupComparableQuotes(options.quotes);
  const rows: OddsResearchRow[] = [];

  // Build 1X2 arb once per match from all match_result quotes (not per selection).
  const matchResultByMatch = new Map<number, OddsQuote[]>();
  for (const quote of options.quotes) {
    if (quote.marketKey !== "match_result") continue;
    const list = matchResultByMatch.get(quote.matchId) ?? [];
    list.push(quote);
    matchResultByMatch.set(quote.matchId, list);
  }

  const arbByMatch = new Map<number, ReturnType<typeof detectTheoreticalOneXTwoArb>>();
  for (const [matchId, matchQuotes] of matchResultByMatch) {
    const meta = options.metaByMatchId.get(matchId);
    if (!meta) continue;
    const lastUpdateAt = latestQuoteTime(matchQuotes);
    const freshness = lastUpdateAt
      ? evaluateResearchFreshness({
          now,
          kickoffAt: meta.kickoffAt,
          sourceUpdatedAt: lastUpdateAt,
          capturedAt: matchQuotes[0].capturedAt,
          maximumCaptureAgeMinutes: config.maximumCaptureAgeMinutes,
        })
      : null;
    const uniqueBooks = new Set(matchQuotes.map((q) => q.bookmakerId)).size;
    if (uniqueBooks < config.minBookmakers) {
      arbByMatch.set(matchId, {
        present: false,
        label: null,
        impliedTotal: Number.POSITIVE_INFINITY,
        legs: [],
        disclosure: "",
        blockedReason: INSUFFICIENT_BOOKS_MESSAGE,
      });
      continue;
    }
    arbByMatch.set(
      matchId,
      detectTheoreticalOneXTwoArb({
        matchId,
        marketKey: "match_result",
        quotes: matchQuotes,
        allLegsFresh: Boolean(freshness?.isFresh),
      }),
    );
  }

  for (const [key, bucket] of groups) {
    const sample = bucket[0];
    const meta = options.metaByMatchId.get(sample.matchId);
    if (!meta) continue;

    const row = buildRowFromBucket({
      key,
      quotes: bucket,
      meta,
      config,
      now,
    });

    if (row.marketKey === "match_result") {
      row.teorikArbitraj = arbByMatch.get(row.matchId) ?? null;
    }

    rows.push(row);
  }

  return sortOddsResearchRowsByDeviation(rows);
}

export function resolveOddsResearchDaysAhead(raw?: number | null): number {
  if (raw != null && Number.isFinite(raw) && raw > 0) {
    return Math.min(Math.floor(raw), 120);
  }
  const fromEnv = Number.parseInt(process.env.ODDS_RESEARCH_DAYS_AHEAD ?? "", 10);
  if (Number.isInteger(fromEnv) && fromEnv > 0) {
    return Math.min(fromEnv, 120);
  }
  return DEFAULT_ODDS_RESEARCH_DAYS_AHEAD;
}

export function filterOddsResearchRows(
  rows: readonly OddsResearchRow[],
  filters: OddsResearchBoardFilters,
  now: Date = new Date(),
): OddsResearchRow[] {
  const team = filters.teamQuery?.trim().toLowerCase() ?? "";
  const book = filters.bookmakerQuery?.trim().toLowerCase() ?? "";
  const timeScope: OddsResearchTimeScope =
    filters.timeScope === "past" || filters.timeScope === "all"
      ? filters.timeScope
      : "future";

  const scoped = filterOddsResearchRowsByTimeScope(rows, timeScope, now);

  return sortOddsResearchRowsByDeviation(
    scoped.filter((row) => {
      if (filters.matchId != null && row.matchId !== filters.matchId) return false;
      if (
        filters.leagueApiId != null &&
        row.leagueApiId !== filters.leagueApiId
      ) {
        return false;
      }
      if (filters.marketKey && row.marketKey !== filters.marketKey) return false;
      if (filters.dateKey && istanbulDateKey(row.kickoffAt) !== filters.dateKey) {
        return false;
      }
      if (team) {
        const hay = `${row.homeTeam} ${row.awayTeam}`.toLowerCase();
        if (!hay.includes(team)) return false;
      }
      if (book) {
        const names = [
          row.bestBookmakerName ?? "",
          ...row.quotes.map((quote) => quote.bookmakerName),
        ]
          .join(" ")
          .toLowerCase();
        if (!names.includes(book)) return false;
      }
      return true;
    }),
  );
}

export async function loadOddsResearchBoard(options?: {
  filters?: OddsResearchBoardFilters;
  config?: Partial<OddsResearchConfig>;
  now?: Date;
  /**
   * Days ahead for kickoff upper bound when matchIds not set.
   * Default covers all typical upcoming odds (future-all), not “this week only”.
   * Pass a large value or rely on env; past matches stay out unless timeScope=past|all.
   */
  daysAhead?: number;
}): Promise<OddsResearchBoard> {
  const now = options?.now ?? new Date();
  const config = resolveOddsResearchConfig(options?.config);
  const daysAhead = resolveOddsResearchDaysAhead(options?.daysAhead);
  const windowEnd = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

  const matchIdFilter = options?.filters?.matchId;
  const timeScope: OddsResearchTimeScope =
    options?.filters?.timeScope === "past" || options?.filters?.timeScope === "all"
      ? options.filters.timeScope
      : "future";

  let fromKickoff: Date | undefined;
  let toKickoff: Date | undefined;
  if (matchIdFilter != null) {
    fromKickoff = undefined;
    toKickoff = undefined;
  } else if (timeScope === "past") {
    fromKickoff = undefined;
    toKickoff = now;
  } else if (timeScope === "all") {
    fromKickoff = undefined;
    toKickoff = windowEnd;
  } else {
    // future-all upcoming (default): not limited to “this week”.
    fromKickoff = now;
    toKickoff = windowEnd;
  }

  const quotes = await loadStoredOddsQuotes({
    matchIds: matchIdFilter != null ? [matchIdFilter] : undefined,
    fromKickoff,
    toKickoff,
    latestSnapshotOnly: true,
  });

  const matchIds = [...new Set(quotes.map((quote) => quote.matchId))];
  const metaByMatchId = await loadMatchMetaForResearch(matchIds);

  const coverageNotes: string[] = [];
  if (!quotes.length) {
    coverageNotes.push(NO_COVERAGE_MESSAGE);
  }

  const rows = filterOddsResearchRows(
    buildOddsResearchRows({
      quotes,
      metaByMatchId,
      config,
      now,
    }),
    options?.filters ?? {},
    now,
  );

  return {
    generatedAt: now,
    config,
    rows,
    coverageNotes,
  };
}

export function emptyBoardMessage(board: OddsResearchBoard): string | null {
  if (board.coverageNotes.length) return board.coverageNotes[0];
  if (!board.rows.length) {
    return "Filtreye uyan oran karşılaştırması bulunamadı";
  }
  return null;
}

export { comparisonKey };
