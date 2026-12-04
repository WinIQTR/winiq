import { resolveScoresWindow } from "./istanbul-window";
import type {
  ScoresBoardModel,
  ScoresDateRange,
  ScoresLeagueGroup,
  ScoresMatchRow,
  ScoresSlateFilter,
} from "./types";

function matchesSlate(row: ScoresMatchRow, slate: ScoresSlateFilter): boolean {
  if (slate === "all") return true;
  if (slate === "live") return row.status === "LIVE";
  if (slate === "finished") return row.status === "FINISHED";
  // scheduled slate: not started / postponed (still on the board)
  return row.status === "SCHEDULED" || row.status === "POSTPONED";
}

export function countBySlate(rows: readonly ScoresMatchRow[]) {
  let live = 0;
  let scheduled = 0;
  let finished = 0;
  for (const row of rows) {
    if (row.status === "LIVE") live += 1;
    else if (row.status === "FINISHED") finished += 1;
    else if (row.status === "SCHEDULED" || row.status === "POSTPONED") {
      scheduled += 1;
    }
  }
  return { all: rows.length, live, scheduled, finished };
}

export function groupScoresByLeague(
  rows: readonly ScoresMatchRow[],
): ScoresLeagueGroup[] {
  const map = new Map<string, ScoresLeagueGroup>();
  for (const row of rows) {
    const leagueKey =
      row.leagueApiId != null
        ? `api:${row.leagueApiId}`
        : `name:${row.leagueName}`;
    let group = map.get(leagueKey);
    if (!group) {
      group = {
        leagueKey,
        leagueName: row.leagueName,
        leagueApiId: row.leagueApiId,
        matches: [],
      };
      map.set(leagueKey, group);
    }
    group.matches.push(row);
  }

  for (const group of map.values()) {
    group.matches.sort(
      (a, b) =>
        new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime() ||
        a.matchId - b.matchId,
    );
  }

  return [...map.values()].sort((a, b) =>
    a.leagueName.localeCompare(b.leagueName, "tr"),
  );
}

export function emptyReason(
  slate: ScoresSlateFilter,
  rangeLabelTr: string,
): { tr: string; en: string } {
  if (slate === "live") {
    return {
      tr: "Şu an Neon’da canlı maç yok. Uydurma skor gösterilmez — poller yazınca burada görünür.",
      en: "No LIVE matches in Neon right now. Fake scores are not shown — they appear when the poller writes.",
    };
  }
  if (slate === "finished") {
    return {
      tr: `${rangeLabelTr} için biten maç yok (Neon).`,
      en: `No finished matches for ${rangeLabelTr} in Neon.`,
    };
  }
  if (slate === "scheduled") {
    return {
      tr: `${rangeLabelTr} için başlamamış maç yok (Neon).`,
      en: `No scheduled matches for ${rangeLabelTr} in Neon.`,
    };
  }
  return {
    tr: `${rangeLabelTr} için Neon’da maç yok. Dünya günü feed’i henüz yok — mevcut lig seti.`,
    en: `No Neon matches for ${rangeLabelTr}. World-day feed not enabled — current league set only.`,
  };
}

/**
 * Pure board builder from already-loaded Neon rows (Golazo slate UX).
 */
export function buildScoresBoard(options: {
  rows: readonly ScoresMatchRow[];
  range: ScoresDateRange;
  slate: ScoresSlateFilter;
  now?: Date;
}): ScoresBoardModel {
  const window = resolveScoresWindow(options.range, options.now);
  const totals = countBySlate(options.rows);
  const filtered = options.rows.filter((row) =>
    matchesSlate(row, options.slate),
  );
  const leagues = groupScoresByLeague(filtered);
  const empty = filtered.length === 0;
  const reason = emptyReason(options.slate, window.dayLabelTr);

  return {
    timezone: "Europe/Istanbul",
    range: options.range,
    slate: options.slate,
    fromDayKey: window.fromDayKey,
    toDayKeyExclusive: window.toDayKeyExclusive,
    dayLabelTr: window.dayLabelTr,
    dayLabelEn: window.dayLabelEn,
    totals,
    leagues,
    empty,
    emptyReasonTr: reason.tr,
    emptyReasonEn: reason.en,
  };
}

/** Honest score text — never invent. */
export function displayScore(row: ScoresMatchRow): string {
  if (row.homeScore == null || row.awayScore == null) {
    if (row.status === "SCHEDULED" || row.status === "POSTPONED") return "–";
    return "–";
  }
  return `${row.homeScore}–${row.awayScore}`;
}

export function statusChip(
  row: ScoresMatchRow,
  locale: "tr" | "en",
): string {
  if (row.status === "LIVE") {
    return row.statusShort && row.statusShort !== "LIVE"
      ? row.statusShort
      : locale === "tr"
        ? "CANLI"
        : "LIVE";
  }
  if (row.status === "FINISHED") return locale === "tr" ? "MS" : "FT";
  if (row.status === "POSTPONED") return locale === "tr" ? "ERT" : "PPD";
  if (row.status === "CANCELLED") return locale === "tr" ? "İPT" : "CANC";
  if (row.statusShort && row.statusShort !== "NS") return row.statusShort;
  return locale === "tr" ? "NS" : "NS";
}
