import { INSUFFICIENT_BOOKS_MESSAGE } from "./config";
import {
  comparisonKey,
  linesEqual,
  normalizeImpliedByBookMargin,
  round,
} from "./normalize";
import type {
  DeviationSignal,
  OddsQuote,
  OddsResearchConfig,
} from "./types";

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/** Leave-one-out median of peer decimal odds (subject excluded). */
export function leaveOneOutMedian(
  subjectOdds: number,
  peerOdds: readonly number[],
): number | null {
  const peers = peerOdds.filter((value) => Number.isFinite(value) && value > 1);
  if (peers.length === 0) return null;
  // peers already exclude subject when caller filters; guard against accidental include
  const withoutExactDupSubject =
    peers.length === 1 && peers[0] === subjectOdds ? [] : peers;
  const pool = withoutExactDupSubject.length ? withoutExactDupSubject : peers;
  if (pool.length === 0) return null;
  return median(pool);
}

export function deviationPct(subjectOdds: number, baseline: number): number {
  if (!(baseline > 0)) return 0;
  return round(((subjectOdds - baseline) / baseline) * 100, 4);
}

/**
 * Same match + market + selection + line only.
 * Different lines (e.g. O2.5 vs O3.5) never share a comparison bucket.
 */
export function groupComparableQuotes(
  quotes: readonly OddsQuote[],
): Map<string, OddsQuote[]> {
  const groups = new Map<string, OddsQuote[]>();
  for (const quote of quotes) {
    if (!(quote.decimalOdds > 1)) continue;
    const key = comparisonKey({
      matchId: quote.matchId,
      marketKey: quote.marketKey,
      selectionKey: quote.selectionKey,
      line: quote.line,
    });
    const bucket = groups.get(key);
    if (bucket) bucket.push(quote);
    else groups.set(key, [quote]);
  }
  return groups;
}

export function quotesMatchLine(
  a: OddsQuote,
  b: OddsQuote,
): boolean {
  return (
    a.matchId === b.matchId &&
    a.marketKey === b.marketKey &&
    a.selectionKey === b.selectionKey &&
    linesEqual(a.line, b.line)
  );
}

/**
 * Compare one bookmaker vs leave-one-out median of others in the same bucket.
 */
export function compareBookmakerToMarket(
  subject: OddsQuote,
  peers: readonly OddsQuote[],
  config: OddsResearchConfig,
): DeviationSignal {
  const sameLinePeers = peers.filter(
    (peer) =>
      peer.bookmakerId !== subject.bookmakerId &&
      quotesMatchLine(subject, peer) &&
      peer.decimalOdds > 1,
  );

  const bookmakerCount = sameLinePeers.length + 1;

  if (bookmakerCount < config.minBookmakers) {
    return {
      subjectBookmakerId: subject.bookmakerId,
      subjectBookmakerName: subject.bookmakerName,
      subjectOdds: subject.decimalOdds,
      leaveOneOutMedian: 0,
      deviationPct: 0,
      bookmakerCount,
      isOranSapmasi: false,
      label: null,
      insufficientReason: INSUFFICIENT_BOOKS_MESSAGE,
    };
  }

  const baseline = leaveOneOutMedian(
    subject.decimalOdds,
    sameLinePeers.map((peer) => peer.decimalOdds),
  );

  if (baseline === null || !(baseline > 0)) {
    return {
      subjectBookmakerId: subject.bookmakerId,
      subjectBookmakerName: subject.bookmakerName,
      subjectOdds: subject.decimalOdds,
      leaveOneOutMedian: 0,
      deviationPct: 0,
      bookmakerCount,
      isOranSapmasi: false,
      label: null,
      insufficientReason: INSUFFICIENT_BOOKS_MESSAGE,
    };
  }

  const pct = deviationPct(subject.decimalOdds, baseline);
  const isOranSapmasi = Math.abs(pct) >= config.deviationLabelThresholdPct;

  return {
    subjectBookmakerId: subject.bookmakerId,
    subjectBookmakerName: subject.bookmakerName,
    subjectOdds: subject.decimalOdds,
    leaveOneOutMedian: round(baseline, 4),
    deviationPct: pct,
    bookmakerCount,
    isOranSapmasi,
    label: isOranSapmasi ? "oran sapması" : "piyasa karşılaştırması",
    insufficientReason: null,
  };
}

/**
 * For 1X2 (or other multi-outcome) books from the same bookmaker sample,
 * return margin-normalized implied probabilities — never raw 1/odds as “true”.
 */
export function marginNormalizedImpliedForBook(
  outcomeOdds: readonly number[],
): number[] {
  return normalizeImpliedByBookMargin(outcomeOdds);
}

export function pickStrongestDeviation(
  signals: readonly DeviationSignal[],
): DeviationSignal | null {
  const usable = signals.filter((signal) => !signal.insufficientReason);
  if (!usable.length) return null;
  return [...usable].sort(
    (a, b) => Math.abs(b.deviationPct) - Math.abs(a.deviationPct),
  )[0];
}
