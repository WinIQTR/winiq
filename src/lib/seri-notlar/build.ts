import { buildTeamCategories, calcH2H, calcHakem } from "./calc";
import type {
  SeriInjuryNote,
  SeriMatchSample,
  SeriNotlarReport,
  SeriPlayerSample,
  SeriRefereeSample,
  SeriScope,
} from "./types";
import { SERI_NOTLAR_PROVIDER, SERI_NOTLAR_VERSION } from "./types";

export type BuildSeriNotlarInput = {
  matchId: number;
  homeTeamId: number;
  awayTeamId: number;
  homeTeam: string;
  awayTeam: string;
  homeSamples: readonly SeriMatchSample[];
  awaySamples: readonly SeriMatchSample[];
  /** Home-perspective samples vs this opponent only. */
  h2hSamples: readonly SeriMatchSample[];
  homePlayers?: readonly SeriPlayerSample[];
  awayPlayers?: readonly SeriPlayerSample[];
  injuries?: readonly SeriInjuryNote[];
  refereeName?: string | null;
  refereeSamples?: readonly SeriRefereeSample[];
  scope?: SeriScope;
  updatedAt?: string | null;
};

export function buildSeriNotlarReport(input: BuildSeriNotlarInput): SeriNotlarReport {
  const scope = input.scope ?? "league";
  const updatedAt = input.updatedAt ?? new Date().toISOString();
  const injuries = input.injuries ?? [];

  const homeCtx = {
    teamId: input.homeTeamId,
    teamName: input.homeTeam,
    samples: input.homeSamples,
    players: input.homePlayers ?? [],
    injuries,
    scope,
    updatedAt,
  };
  const awayCtx = {
    teamId: input.awayTeamId,
    teamName: input.awayTeam,
    samples: input.awaySamples,
    players: input.awayPlayers ?? [],
    injuries,
    scope,
    updatedAt,
  };

  return {
    version: SERI_NOTLAR_VERSION,
    matchId: input.matchId,
    homeTeamId: input.homeTeamId,
    awayTeamId: input.awayTeamId,
    homeTeam: input.homeTeam,
    awayTeam: input.awayTeam,
    scope,
    provider: SERI_NOTLAR_PROVIDER,
    updatedAt,
    home: {
      teamId: input.homeTeamId,
      teamName: input.homeTeam,
      role: "home",
      categories: buildTeamCategories(homeCtx),
    },
    away: {
      teamId: input.awayTeamId,
      teamName: input.awayTeam,
      role: "away",
      categories: buildTeamCategories(awayCtx),
    },
    shared: {
      h2h: calcH2H(input.homeTeam, input.awayTeam, input.h2hSamples, updatedAt),
      hakem: calcHakem(
        input.refereeName ?? null,
        input.refereeSamples ?? [],
        updatedAt,
      ),
    },
  };
}
