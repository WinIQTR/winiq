import {
  getEuropeanCompetitions,
} from "@/config/competitions";

export type EuropeCupCode = "UCL" | "UEL" | "UECL";

export type EuropeCupMembership = {
  code: EuropeCupCode;
  apiId: number;
  name: string;
  shortName: string;
  matchesPlayed: number;
  /** League-phase table rank when available (1-based). */
  tableRank: number | null;
};

export type TeamEuropeCupProfile = {
  teamId: number;
  teamName: string;
  cups: EuropeCupMembership[];
};

export type PostEuropeLeagueResult = "W" | "D" | "L";

/** Light schedule-context tag — not a tip and not an edge claim. */
export type EuropeFollowBetTone = "dikkat" | "notr";

/** Rest days at or below this → Dikkat (short turnaround). */
export const EUROPE_FOLLOW_DIKKAT_REST_DAYS = 3;

export type PostEuropeLeagueRow = {
  teamId: number;
  teamName: string;
  cupCode: EuropeCupCode;
  cupName: string;
  europeMatchId: number;
  europeKickoffAt: Date;
  europeOpponent: string;
  europeScoreLabel: string;
  leagueMatchId: number;
  leagueName: string;
  leagueKickoffAt: Date;
  leagueOpponent: string;
  leagueScoreLabel: string;
  result: PostEuropeLeagueResult;
  restDays: number;
};

/** Honest schedule/result observation — not a tip and not an edge claim. */
export type EuropeImpactTone = "etkiliyor" | "etkilemiyor" | "belirsiz";

/** Optional Neon match-team stats (only when rows exist). */
export type PostEuropeMatchStatsSnapshot = {
  shots: number | null;
  shotsOnTarget: number | null;
  possession: number | null;
  expectedGoals: number | null;
};

/**
 * Every finished domestic match in the window after a Europe fixture
 * (until the next Europe kickoff, or season end after the last Europe return).
 */
export type PostEuropeDomesticDetailRow = PostEuropeLeagueRow & {
  /** Goals scored by the selected team in the league match. */
  goalsScored: number;
  /** Goals conceded by the selected team. */
  goalsConceded: number;
  conceded: boolean;
  /** True when the selected team was home in the domestic match. */
  isHome: boolean;
  /** 1 = first domestic after that Europe fixture. */
  domesticIndex: number;
  /**
   * Consecutive domestic matches (in this Europe→next-Europe window)
   * ending here where the team conceded ≥1. 0 if clean sheet.
   */
  consecutiveConceded: number;
  impactTone: EuropeImpactTone;
  commentaryTr: string;
  commentaryEn: string;
  /** True when Neon has a MatchTeamStatistic row for this team/match. */
  hasTeamStats: boolean;
  teamStats: PostEuropeMatchStatsSnapshot | null;
};

/** Venue for a team's domestic league match (not European cups). */
export type DomesticVenueFilter = "ALL" | "HOME" | "AWAY";

/**
 * Full finished domestic-league season row for a Europe-playing team
 * (Neon domestic competitions only — not UCL/UEL/UECL).
 */
export type TeamDomesticSeasonRow = {
  teamId: number;
  teamName: string;
  matchId: number;
  kickoffAt: Date;
  leagueName: string;
  opponent: string;
  scoreLabel: string;
  result: PostEuropeLeagueResult;
  isHome: boolean;
  goalsScored: number;
  goalsConceded: number;
  conceded: boolean;
  /** Preceding Europe fixture when this match sits in a post-Europe window. */
  afterEuropeMatchId: number | null;
  afterEuropeOpponent: string | null;
  afterEuropeScoreLabel: string | null;
  hasTeamStats: boolean;
  teamStats: PostEuropeMatchStatsSnapshot | null;
};

export type EuropeCupContextBundle = {
  seasonYear: number;
  byTeamId: Record<number, TeamEuropeCupProfile>;
  postEuropeRows: PostEuropeLeagueRow[];
  /** All domestic matches after each Europe fixture (team detail). */
  postEuropeDetailRows: PostEuropeDomesticDetailRow[];
  /**
   * Every finished domestic-league match for Europe teams this season
   * (includes pre-first-Europe matches omitted from postEuropeDetailRows).
   */
  domesticSeasonRows: TeamDomesticSeasonRow[];
  summary: {
    teamsInEurope: number;
    postEuropeSamples: number;
    wins: number;
    draws: number;
    losses: number;
    detailSamples: number;
    domesticSeasonSamples: number;
  };
};

/** Keep domestic rows that match All / Home / Away venue filter. */
export function filterDomesticByVenue<T extends { isHome: boolean }>(
  rows: readonly T[],
  venue: DomesticVenueFilter,
): T[] {
  if (venue === "HOME") return rows.filter((row) => row.isHome);
  if (venue === "AWAY") return rows.filter((row) => !row.isHome);
  return [...rows];
}

export function europeCupCodeForApiId(apiId: number): EuropeCupCode | null {
  const competition = getEuropeanCompetitions().find((item) => item.apiId === apiId);
  if (!competition) return null;
  if (competition.shortName === "UCL" || apiId === 2) return "UCL";
  if (competition.shortName === "UEL" || apiId === 3) return "UEL";
  if (competition.shortName === "UECL" || apiId === 848) return "UECL";
  return null;
}

export function europeCupLabel(
  code: EuropeCupCode,
  locale: "tr" | "en" = "tr",
): string {
  if (locale === "en") {
    if (code === "UCL") return "UCL";
    if (code === "UEL") return "UEL";
    return "UECL";
  }
  if (code === "UCL") return "ŞL";
  if (code === "UEL") return "AL";
  return "KL";
}

export function europeCupTitle(
  code: EuropeCupCode,
  locale: "tr" | "en" = "tr",
): string {
  if (code === "UCL") {
    return locale === "tr" ? "Şampiyonlar Ligi" : "Champions League";
  }
  if (code === "UEL") {
    return locale === "tr" ? "Avrupa Ligi" : "Europa League";
  }
  return locale === "tr" ? "Konferans Ligi" : "Conference League";
}

export function europeCupRankLabel(
  code: EuropeCupCode,
  tableRank: number | null | undefined,
  locale: "tr" | "en" = "tr",
): string {
  const cup = europeCupLabel(code, locale);
  if (tableRank == null || !Number.isFinite(tableRank) || tableRank < 1) {
    return cup;
  }
  return `${cup} #${Math.round(tableRank)}`;
}

type RankMatchInput = {
  status: string;
  round?: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homeTeamId: number;
  awayTeamId: number;
  leagueApiId: number;
};

type StandingAcc = {
  played: number;
  points: number;
  gf: number;
  ga: number;
};

/**
 * League-phase table ranks for UCL / UEL / UECL from finished results.
 * Qualifying / play-off / knockout matches are ignored for ranking.
 */
export function computeEuropeCupTableRanks(
  matches: readonly RankMatchInput[],
  classifyRound: (round: string | null | undefined) => string,
): Map<number, Partial<Record<EuropeCupCode, number>>> {
  const byCup = new Map<EuropeCupCode, Map<number, StandingAcc>>();

  for (const match of matches) {
    if (match.status !== "FINISHED") continue;
    if (match.homeScore == null || match.awayScore == null) continue;
    const code = europeCupCodeForApiId(match.leagueApiId);
    if (!code) continue;
    if (classifyRound(match.round) !== "LEAGUE") continue;

    let table = byCup.get(code);
    if (!table) {
      table = new Map();
      byCup.set(code, table);
    }
    const touch = (teamId: number) => {
      let row = table!.get(teamId);
      if (!row) {
        row = { played: 0, points: 0, gf: 0, ga: 0 };
        table!.set(teamId, row);
      }
      return row;
    };
    const home = touch(match.homeTeamId);
    const away = touch(match.awayTeamId);
    home.played += 1;
    away.played += 1;
    home.gf += match.homeScore;
    home.ga += match.awayScore;
    away.gf += match.awayScore;
    away.ga += match.homeScore;
    if (match.homeScore > match.awayScore) home.points += 3;
    else if (match.awayScore > match.homeScore) away.points += 3;
    else {
      home.points += 1;
      away.points += 1;
    }
  }

  const ranks = new Map<number, Partial<Record<EuropeCupCode, number>>>();
  for (const [code, table] of byCup) {
    const ordered = [...table.entries()].sort(([, a], [, b]) =>
      b.points - a.points ||
      b.gf - b.ga - (a.gf - a.ga) ||
      b.gf - a.gf,
    );
    ordered.forEach(([teamId], index) => {
      const current = ranks.get(teamId) ?? {};
      current[code] = index + 1;
      ranks.set(teamId, current);
    });
  }
  return ranks;
}

type DomesticMatchLike = {
  id: number;
  kickoffAt: Date;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  homeTeamId: number;
  awayTeamId: number;
};

/**
 * Pure helper: after a European kickoff, pick the next finished domestic
 * league match for the same team (used by loaders + selftests).
 */
export function pickNextDomesticAfterEurope<T extends DomesticMatchLike>(
  teamId: number,
  europeKickoffAt: Date,
  domesticMatches: readonly T[],
): T | null {
  const window = pickDomesticWindowAfterEurope(
    teamId,
    europeKickoffAt,
    null,
    domesticMatches,
  );
  return window[0] ?? null;
}

/**
 * All finished domestic matches for the team after `europeKickoffAt` and
 * before `nextEuropeKickoffAt` (exclusive). Pass `null` for next when this
 * is the season’s last Europe return (window runs to end of available data).
 */
export function pickDomesticWindowAfterEurope<T extends DomesticMatchLike>(
  teamId: number,
  europeKickoffAt: Date,
  nextEuropeKickoffAt: Date | null,
  domesticMatches: readonly T[],
): T[] {
  const start = europeKickoffAt.getTime();
  const end = nextEuropeKickoffAt?.getTime() ?? Number.POSITIVE_INFINITY;
  return domesticMatches
    .filter((match) => {
      if (match.homeTeamId !== teamId && match.awayTeamId !== teamId) return false;
      if (match.status !== "FINISHED") return false;
      if (match.homeScore === null || match.awayScore === null) return false;
      const kick = match.kickoffAt.getTime();
      return kick > start && kick < end;
    })
    .sort((left, right) => left.kickoffAt.getTime() - right.kickoffAt.getTime());
}

export function goalsForTeam(
  teamId: number,
  homeTeamId: number,
  homeScore: number,
  awayScore: number,
): { scored: number; conceded: number } {
  const isHome = teamId === homeTeamId;
  return {
    scored: isHome ? homeScore : awayScore,
    conceded: isHome ? awayScore : homeScore,
  };
}

/**
 * Honest, deterministic TR/EN note from rest + result + concede streak.
 * Never invents edge; labels observation only.
 */
export function europeImpactCommentary(input: {
  restDays: number;
  result: PostEuropeLeagueResult;
  conceded: boolean;
  consecutiveConceded: number;
  isFirstAfterEurope: boolean;
  dikkatMaxRestDays?: number;
}): {
  tone: EuropeImpactTone;
  commentaryTr: string;
  commentaryEn: string;
} {
  const dikkatMax = input.dikkatMaxRestDays ?? EUROPE_FOLLOW_DIKKAT_REST_DAYS;
  const shortRest = Number.isFinite(input.restDays) && input.restDays <= dikkatMax;
  const streak = Math.max(0, Math.floor(input.consecutiveConceded));

  if (streak >= 3) {
    return {
      tone: "etkiliyor",
      commentaryTr: `Avrupa sonrası ${streak} peş peşe gol yeme — etkilediği izlenimi. Kenar iddiası yok.`,
      commentaryEn: `${streak} consecutive conceded after Europe — looks affected. No edge claim.`,
    };
  }

  if (shortRest && input.result === "L") {
    return {
      tone: "etkiliyor",
      commentaryTr: `${input.restDays}g kısa dönüş sonrası mağlubiyet — etkilediği izlenimi. Öneri değil.`,
      commentaryEn: `Loss after ${input.restDays}d short turnaround — looks affected. Not a tip.`,
    };
  }

  if (shortRest && streak >= 2) {
    return {
      tone: "etkiliyor",
      commentaryTr: `Kısa dinlenme + ${streak} peş peşe gol yeme — etkilediği izlenimi. Uydurma kenar yok.`,
      commentaryEn: `Short rest + ${streak} consecutive conceded — looks affected. No invented edge.`,
    };
  }

  if (shortRest && input.result === "W" && !input.conceded) {
    return {
      tone: "etkilemiyor",
      commentaryTr: `Kısa dinlenmeye rağmen galibiyet + clean sheet — etkilemiyor görünüyor.`,
      commentaryEn: `Win + clean sheet despite short rest — looks unaffected.`,
    };
  }

  if (!shortRest && input.result === "W" && !input.conceded) {
    return {
      tone: "etkilemiyor",
      commentaryTr: `Olağan aralık + galibiyet / clean sheet — etkilemiyor görünüyor.`,
      commentaryEn: `Ordinary gap + win / clean sheet — looks unaffected.`,
    };
  }

  if (!shortRest && input.result === "W") {
    return {
      tone: "etkilemiyor",
      commentaryTr: `Olağan dinlenme sonrası galibiyet — etkilemiyor görünüyor.`,
      commentaryEn: `Win after ordinary rest — looks unaffected.`,
    };
  }

  if (input.isFirstAfterEurope && shortRest && input.conceded) {
    return {
      tone: "belirsiz",
      commentaryTr: `Kısa dönüşte gol yedi; tek örnek — net etki belirsiz.`,
      commentaryEn: `Conceded on short turnaround; single sample — impact unclear.`,
    };
  }

  return {
    tone: "belirsiz",
    commentaryTr: `Net etki yok; karışık / yetersiz örnek. Takvim notu; öneri değil.`,
    commentaryEn: `No clear impact; mixed / thin sample. Schedule note; not a tip.`,
  };
}

export function europeImpactToneLabel(
  tone: EuropeImpactTone,
  locale: "tr" | "en" = "tr",
): string {
  if (tone === "etkiliyor") {
    return locale === "tr" ? "Etkiliyor" : "Affected";
  }
  if (tone === "etkilemiyor") {
    return locale === "tr" ? "Etkilemiyor" : "Unaffected";
  }
  return locale === "tr" ? "Belirsiz" : "Unclear";
}

export function consecutiveConcededSeriesLabel(
  consecutiveConceded: number,
  locale: "tr" | "en" = "tr",
): string {
  if (consecutiveConceded < 2) {
    return locale === "tr" ? "—" : "—";
  }
  return locale === "tr"
    ? `Gol yeme ×${consecutiveConceded}`
    : `Conceded ×${consecutiveConceded}`;
}

/**
 * Honest schedule tag for Europe → first domestic: short rest = Dikkat,
 * otherwise Nötr. Never invents edge or a tip.
 */
export function europeFollowBetTone(
  restDays: number,
  dikkatMaxRestDays: number = EUROPE_FOLLOW_DIKKAT_REST_DAYS,
): EuropeFollowBetTone {
  if (!Number.isFinite(restDays) || restDays < 0) return "notr";
  return restDays <= dikkatMaxRestDays ? "dikkat" : "notr";
}

export function europeFollowBetToneLabel(
  tone: EuropeFollowBetTone,
  locale: "tr" | "en" = "tr",
): string {
  if (tone === "dikkat") {
    return locale === "tr" ? "Dikkat" : "Caution";
  }
  return locale === "tr" ? "Nötr" : "Neutral";
}

export function europeFollowBetToneNote(
  tone: EuropeFollowBetTone,
  restDays: number,
  locale: "tr" | "en" = "tr",
): string {
  if (tone === "dikkat") {
    return locale === "tr"
      ? `${restDays}g dinlenme · kısa dönüş; yorgunluk riski olabilir. Kenar iddiası yok.`
      : `${restDays}d rest · short turnaround; fatigue risk possible. No edge claim.`;
  }
  return locale === "tr"
    ? `${restDays}g dinlenme · olağan aralık. Takvim notu; öneri değil.`
    : `${restDays}d rest · ordinary gap. Schedule note; not a tip.`;
}

export function postEuropeResultLabel(
  result: PostEuropeLeagueResult,
  locale: "tr" | "en" = "tr",
): string {
  if (result === "W") return locale === "tr" ? "G" : "W";
  if (result === "D") return locale === "tr" ? "B" : "D";
  return locale === "tr" ? "M" : "L";
}

export function postEuropeResultTitle(
  result: PostEuropeLeagueResult,
  locale: "tr" | "en" = "tr",
): string {
  if (result === "W") {
    return locale === "tr" ? "Galibiyet" : "Win";
  }
  if (result === "D") {
    return locale === "tr" ? "Beraberlik" : "Draw";
  }
  return locale === "tr" ? "Mağlubiyet" : "Loss";
}
