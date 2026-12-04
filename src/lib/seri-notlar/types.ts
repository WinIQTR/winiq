/**
 * Seri Notlar — typed match-analysis records (past performance only).
 * Feature version: seri-notlar@v1. Production locked model must not import these into scoring.
 */

export const SERI_NOTLAR_VERSION = "seri-notlar@v1";
export const SERI_NOTLAR_PROVIDER = "API_FOOTBALL";

export type SeriVenue = "home" | "away" | "overall";
export type SeriScope = "league" | "all" | "h2h" | "referee";
export type SeriPeriod = "last5" | "last10" | "season" | "h2h" | "career";

export type SeriCategoryId =
  | "genel"
  | "saha"
  | "ilk_yari"
  | "ikinci_yari"
  | "gol_dakikalari"
  | "skor_dagilimi"
  | "korner"
  | "sut"
  | "kart"
  | "penalti"
  | "oyuncular"
  | "hakem"
  | "h2h";

export type SeriCompetitionKind = "league" | "cup" | "other";

export type SeriGoalEvent = {
  elapsed: number;
  extra: number | null;
  teamId: number;
  detail: string | null;
  playerName: string | null;
};

export type SeriCardEvent = {
  elapsed: number;
  extra: number | null;
  teamId: number;
  detail: string | null; // Yellow Card / Red Card / …
};

export type SeriMatchSample = {
  matchId: number;
  kickoffAt: string;
  venue: "home" | "away";
  opponentId: number;
  opponentName: string | null;
  leagueName: string | null;
  competitionKind: SeriCompetitionKind;
  gf: number;
  ga: number;
  htGf: number | null;
  htGa: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  yellowCards: number | null;
  redCards: number | null;
  possession: number | null;
  xg: number | null;
  xga: number | null;
  /** Opponent team-stat row when present. */
  oppShots: number | null;
  oppShotsOnTarget: number | null;
  oppCorners: number | null;
  oppYellowCards: number | null;
  oppRedCards: number | null;
  oppFouls: number | null;
  goalEvents: SeriGoalEvent[];
  cardEvents: SeriCardEvent[];
  /** Penalties scored by this team (from events). */
  penaltiesScored: number;
  penaltiesMissed: number;
  penaltiesConceded: number;
};

export type SeriPlayerSample = {
  playerId: number;
  playerName: string;
  teamId: number;
  starter: boolean;
  minutes: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  matchId: number;
  kickoffAt: string;
};

export type SeriInjuryNote = {
  playerId: number;
  playerName: string;
  teamId: number;
  status: string;
  injuryType: string | null;
};

export type SeriRefereeSample = {
  matchId: number;
  kickoffAt: string;
  yellowCards: number;
  redCards: number;
  fouls: number;
  homeTeam: string;
  awayTeam: string;
};

export type SeriStatValue = {
  key: string;
  /** English source label for i18n. */
  labelEn: string;
  /** Display value already formatted, or null → "Veri mevcut değil". */
  value: string | null;
  /** Numeric 0–1 rate for bars when meaningful. */
  rate: number | null;
  sampleSize: number;
  period: SeriPeriod;
  scope: SeriScope;
  venue: SeriVenue;
  lowSample: boolean;
  available: boolean;
};

export type SeriNote = {
  sourceEn: string;
  vars: Record<string, string>;
  sampleSize: number;
  period: SeriPeriod;
  scope: SeriScope;
  lowSample: boolean;
};

export type SeriCategoryBlock = {
  id: SeriCategoryId;
  titleEn: string;
  available: boolean;
  emptyReasonEn: string | null;
  notes: SeriNote[];
  stats: SeriStatValue[];
  meta: {
    period: SeriPeriod;
    sampleSize: number;
    scope: SeriScope;
    provider: string;
    updatedAt: string | null;
    lowSample: boolean;
  };
};

export type SeriTeamBundle = {
  teamId: number;
  teamName: string;
  role: "home" | "away";
  categories: SeriCategoryBlock[];
};

export type SeriNotlarReport = {
  version: string;
  matchId: number;
  homeTeamId: number;
  awayTeamId: number;
  homeTeam: string;
  awayTeam: string;
  scope: SeriScope;
  provider: string;
  updatedAt: string;
  home: SeriTeamBundle;
  away: SeriTeamBundle;
  shared: {
    h2h: SeriCategoryBlock;
    hakem: SeriCategoryBlock;
  };
};
