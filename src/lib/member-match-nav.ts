import {
  applySpecialChipFilters,
  buildSpecialCandidates,
  filterSpecialMatches,
  loadSpecialListPredictions,
  parseSpecialOddsBand,
  parseSpecialProbMin,
  sortSpecialCandidates,
  type SpecialListRange,
} from "@/lib/special-list";
import { loadDashboardPredictionSnapshot } from "@/lib/prediction-dashboard-snapshot";

export type MatchNavSource = "member" | "special";

export type MatchNavQuery = {
  from?: string | null;
  range?: string | null;
  market?: string | null;
  pMin?: string | null;
  odds?: string | null;
};

export type MatchNeighbors = {
  source: MatchNavSource;
  prevId: number | null;
  nextId: number | null;
  /** Query string to keep on prev/next links (leading `?` omitted when empty). */
  keepQuery: string;
};

const RECENT_MS = 36 * 60 * 60 * 1000;
const UPCOMING_HORIZON_MS = 14 * 24 * 60 * 60 * 1000;

function uniqueIds(ids: Iterable<number>): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const id of ids) {
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function neighborsFromIds(
  orderedIds: number[],
  matchId: number,
): Pick<MatchNeighbors, "prevId" | "nextId"> {
  const index = orderedIds.indexOf(matchId);
  if (index < 0) return { prevId: null, nextId: null };
  return {
    prevId: index > 0 ? orderedIds[index - 1]! : null,
    nextId: index < orderedIds.length - 1 ? orderedIds[index + 1]! : null,
  };
}

function parseNavSource(from: string | null | undefined): MatchNavSource {
  return from === "special" ? "special" : "member";
}

function parseSpecialRange(range: string | null | undefined): SpecialListRange {
  return range === "week" ? "week" : "day";
}

/** Build the query string preserved across prev/next hops. */
export function buildMatchNavKeepQuery(query: MatchNavQuery): string {
  const params = new URLSearchParams();
  const source = parseNavSource(query.from);
  if (source === "special") {
    params.set("from", "special");
    if (query.range === "week") params.set("range", "week");
    if (query.market && query.market !== "ALL") params.set("market", query.market);
    if (query.pMin) params.set("pMin", query.pMin);
    if (query.odds) params.set("odds", query.odds);
  } else if (query.from === "member") {
    params.set("from", "member");
  }
  const raw = params.toString();
  return raw;
}

function hrefQuerySuffix(keepQuery: string): string {
  return keepQuery ? `?${keepQuery}` : "";
}

export function matchNavHref(matchId: number, keepQuery: string): string {
  return `/member/matches/${matchId}${hrefQuerySuffix(keepQuery)}`;
}

async function loadSpecialOrderedMatchIds(query: MatchNavQuery): Promise<number[]> {
  const { predictions } = await loadSpecialListPredictions();
  const range = parseSpecialRange(query.range);
  const market = query.market?.trim() || "ALL";
  const probMin = parseSpecialProbMin(query.pMin);
  const oddsBand = parseSpecialOddsBand(query.odds);
  const matches = filterSpecialMatches(predictions, range);
  const candidates = applySpecialChipFilters(
    sortSpecialCandidates(buildSpecialCandidates(matches, market), {
      sortProb: true,
    }),
    { probMin, oddsBand },
  );
  return uniqueIds(candidates.map((row) => row.prediction.matchId));
}

/**
 * Kickoff-ordered upcoming + recent window from the member catalog snapshot
 * (same archive the member match list draws from).
 */
async function loadMemberCatalogOrderedMatchIds(
  currentMatchId: number,
  now = new Date(),
): Promise<number[]> {
  const predictions = await loadDashboardPredictionSnapshot(5_000);
  const start = now.getTime() - RECENT_MS;
  const end = now.getTime() + UPCOMING_HORIZON_MS;

  const windowed = predictions
    .filter((row) => {
      if (row.matchId === currentMatchId) return true;
      const t = row.kickoffAt.getTime();
      return t >= start && t <= end;
    })
    .sort(
      (a, b) =>
        a.kickoffAt.getTime() - b.kickoffAt.getTime() || a.matchId - b.matchId,
    );

  return uniqueIds(windowed.map((row) => row.matchId));
}

/**
 * Resolve previous / next match ids for the member match detail header.
 * Prefer Special List order when `from=special`; otherwise member catalog
 * kickoff order (upcoming + recent).
 */
export async function resolveMatchNeighbors(
  matchId: number,
  query: MatchNavQuery = {},
): Promise<MatchNeighbors> {
  const source = parseNavSource(query.from);
  const keepQuery = buildMatchNavKeepQuery(query);

  if (source === "special") {
    const specialIds = await loadSpecialOrderedMatchIds(query);
    if (specialIds.includes(matchId)) {
      return { source, keepQuery, ...neighborsFromIds(specialIds, matchId) };
    }
    // Deep-link / filter miss → fall back to catalog order, drop special query.
    const catalogIds = await loadMemberCatalogOrderedMatchIds(matchId);
    return {
      source: "member",
      keepQuery: "",
      ...neighborsFromIds(catalogIds, matchId),
    };
  }

  const catalogIds = await loadMemberCatalogOrderedMatchIds(matchId);
  return { source: "member", keepQuery, ...neighborsFromIds(catalogIds, matchId) };
}
