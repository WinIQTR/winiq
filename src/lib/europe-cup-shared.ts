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
};

export type TeamEuropeCupProfile = {
  teamId: number;
  teamName: string;
  cups: EuropeCupMembership[];
};

export type PostEuropeLeagueResult = "W" | "D" | "L";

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
