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

export type EuropeCupContextBundle = {
  seasonYear: number;
  byTeamId: Record<number, TeamEuropeCupProfile>;
  postEuropeRows: PostEuropeLeagueRow[];
  summary: {
    teamsInEurope: number;
    postEuropeSamples: number;
    wins: number;
    draws: number;
    losses: number;
  };
};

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

/**
 * Pure helper: after a European kickoff, pick the next finished domestic
 * league match for the same team (used by loaders + selftests).
 */
export function pickNextDomesticAfterEurope<T extends {
  id: number;
  kickoffAt: Date;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  homeTeamId: number;
  awayTeamId: number;
}>(
  teamId: number,
  europeKickoffAt: Date,
  domesticMatches: readonly T[],
): T | null {
  const next = domesticMatches
    .filter(
      (match) =>
        (match.homeTeamId === teamId || match.awayTeamId === teamId) &&
        match.status === "FINISHED" &&
        match.homeScore !== null &&
        match.awayScore !== null &&
        match.kickoffAt.getTime() > europeKickoffAt.getTime(),
    )
    .sort((left, right) => left.kickoffAt.getTime() - right.kickoffAt.getTime())[0];
  return next ?? null;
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
