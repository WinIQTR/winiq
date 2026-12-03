import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { prisma } from "@/lib/prisma";
import {
  refereeNamesMatch,
  stripRefereeCountrySuffix,
} from "@/lib/referee-profile";

import { buildSeriNotlarReport } from "./build";
import { competitionKindFromLeagueType, takeLast } from "./helpers";
import type {
  SeriInjuryNote,
  SeriMatchSample,
  SeriNotlarReport,
  SeriPlayerSample,
  SeriRefereeSample,
  SeriScope,
} from "./types";

type MatchRow = {
  id: number;
  kickoffAt: Date;
  homeTeamId: number;
  awayTeamId: number;
  homeScore: number | null;
  awayScore: number | null;
  halfTimeHomeScore: number | null;
  halfTimeAwayScore: number | null;
  referee: string | null;
  homeTeam: { id: number; name: string };
  awayTeam: { id: number; name: string };
  season: { league: { name: string; type: string | null } };
  teamStatistics: Array<{
    teamId: number;
    shots: number | null;
    shotsOnTarget: number | null;
    corners: number | null;
    fouls: number | null;
    yellowCards: number | null;
    redCards: number | null;
    possession: number | null;
    expectedGoals: number | null;
    expectedGoalsAgainst: number | null;
  }>;
  matchEvents: Array<{
    teamId: number | null;
    elapsed: number;
    extra: number | null;
    type: string;
    detail: string | null;
    playerName: string | null;
  }>;
};

function toSample(
  match: MatchRow,
  teamId: number,
): SeriMatchSample | null {
  if (match.homeScore == null || match.awayScore == null) return null;
  const isHome = match.homeTeamId === teamId;
  if (!isHome && match.awayTeamId !== teamId) return null;

  const gf = isHome ? match.homeScore : match.awayScore;
  const ga = isHome ? match.awayScore : match.homeScore;
  const htGf = isHome ? match.halfTimeHomeScore : match.halfTimeAwayScore;
  const htGa = isHome ? match.halfTimeAwayScore : match.halfTimeHomeScore;
  const ownStats = match.teamStatistics.find((s) => s.teamId === teamId) ?? null;
  const oppId = isHome ? match.awayTeamId : match.homeTeamId;
  const oppStats = match.teamStatistics.find((s) => s.teamId === oppId) ?? null;
  const oppName = isHome ? match.awayTeam.name : match.homeTeam.name;

  const goalEvents = match.matchEvents
    .filter((e) => e.type.toLowerCase() === "goal" && e.teamId != null)
    .map((e) => ({
      elapsed: e.elapsed,
      extra: e.extra,
      teamId: e.teamId as number,
      detail: e.detail,
      playerName: e.playerName,
    }));

  const cardEvents = match.matchEvents
    .filter((e) => e.type.toLowerCase() === "card" && e.teamId != null)
    .map((e) => ({
      elapsed: e.elapsed,
      extra: e.extra,
      teamId: e.teamId as number,
      detail: e.detail,
    }));

  let penaltiesScored = 0;
  let penaltiesMissed = 0;
  let penaltiesConceded = 0;
  for (const e of match.matchEvents) {
    const detail = (e.detail ?? "").toLowerCase();
    if (e.type.toLowerCase() !== "goal" && !detail.includes("penalty")) continue;
    if (detail.includes("missed penalty")) {
      if (e.teamId === teamId) penaltiesMissed += 1;
      continue;
    }
    if (e.type.toLowerCase() === "goal" && detail.includes("penalty")) {
      if (e.teamId === teamId) penaltiesScored += 1;
      else if (e.teamId != null) penaltiesConceded += 1;
    }
  }

  return {
    matchId: match.id,
    kickoffAt: match.kickoffAt.toISOString(),
    venue: isHome ? "home" : "away",
    opponentId: oppId,
    opponentName: oppName,
    leagueName: match.season.league.name,
    competitionKind: competitionKindFromLeagueType(match.season.league.type),
    gf,
    ga,
    htGf: htGf ?? null,
    htGa: htGa ?? null,
    shots: ownStats?.shots ?? null,
    shotsOnTarget: ownStats?.shotsOnTarget ?? null,
    corners: ownStats?.corners ?? null,
    fouls: ownStats?.fouls ?? null,
    yellowCards: ownStats?.yellowCards ?? null,
    redCards: ownStats?.redCards ?? null,
    possession: ownStats?.possession ?? null,
    xg: ownStats?.expectedGoals ?? null,
    xga: ownStats?.expectedGoalsAgainst ?? null,
    oppShots: oppStats?.shots ?? null,
    oppShotsOnTarget: oppStats?.shotsOnTarget ?? null,
    oppCorners: oppStats?.corners ?? null,
    oppYellowCards: oppStats?.yellowCards ?? null,
    oppRedCards: oppStats?.redCards ?? null,
    oppFouls: oppStats?.fouls ?? null,
    goalEvents,
    cardEvents,
    penaltiesScored,
    penaltiesMissed,
    penaltiesConceded,
  };
}

const matchSelect = {
  id: true,
  kickoffAt: true,
  homeTeamId: true,
  awayTeamId: true,
  homeScore: true,
  awayScore: true,
  halfTimeHomeScore: true,
  halfTimeAwayScore: true,
  referee: true,
  homeTeam: { select: { id: true, name: true } },
  awayTeam: { select: { id: true, name: true } },
  season: { select: { league: { select: { name: true, type: true } } } },
  teamStatistics: {
    select: {
      teamId: true,
      shots: true,
      shotsOnTarget: true,
      corners: true,
      fouls: true,
      yellowCards: true,
      redCards: true,
      possession: true,
      expectedGoals: true,
      expectedGoalsAgainst: true,
    },
  },
  matchEvents: {
    select: {
      teamId: true,
      elapsed: true,
      extra: true,
      type: true,
      detail: true,
      playerName: true,
    },
  },
} as const;

async function loadFinishedForTeams(
  teamIds: number[],
  before: Date,
  seasonYear: number,
  lastN: number,
): Promise<MatchRow[]> {
  const rows = await prisma.match.findMany({
    where: {
      status: "FINISHED",
      homeScore: { not: null },
      awayScore: { not: null },
      kickoffAt: { lt: before },
      season: { year: seasonYear },
      OR: [{ homeTeamId: { in: teamIds } }, { awayTeamId: { in: teamIds } }],
    },
    select: matchSelect,
    orderBy: { kickoffAt: "asc" },
  });
  // Keep enough history per team (lastN each) — trim later per team.
  void lastN;
  return rows as unknown as MatchRow[];
}

function samplesForTeam(
  rows: MatchRow[],
  teamId: number,
  lastN: number,
): SeriMatchSample[] {
  const out: SeriMatchSample[] = [];
  for (const row of rows) {
    if (row.homeTeamId !== teamId && row.awayTeamId !== teamId) continue;
    const sample = toSample(row, teamId);
    if (sample) out.push(sample);
  }
  return takeLast(out, lastN);
}

async function loadPlayers(
  teamIds: number[],
  before: Date,
  seasonYear: number,
  lastNMatches = 10,
): Promise<SeriPlayerSample[]> {
  const perfs = await prisma.playerMatchPerformance.findMany({
    where: {
      teamId: { in: teamIds },
      minutes: { gt: 0 },
      match: {
        status: "FINISHED",
        kickoffAt: { lt: before },
        season: { year: seasonYear },
      },
    },
    select: {
      playerId: true,
      teamId: true,
      matchId: true,
      starter: true,
      minutes: true,
      goals: true,
      assists: true,
      shots: true,
      shotsOnTarget: true,
      yellowCards: true,
      redCards: true,
      player: { select: { name: true } },
      match: { select: { kickoffAt: true } },
    },
    orderBy: { match: { kickoffAt: "desc" } },
    take: teamIds.length * lastNMatches * 25,
  });

  // Keep performances from each team's most recent lastNMatches only.
  const matchIdsByTeam = new Map<number, Set<number>>();
  const orderedMatchIdsByTeam = new Map<number, number[]>();
  for (const p of perfs) {
    const list = orderedMatchIdsByTeam.get(p.teamId) ?? [];
    if (!list.includes(p.matchId)) list.push(p.matchId);
    orderedMatchIdsByTeam.set(p.teamId, list);
  }
  for (const [teamId, ids] of orderedMatchIdsByTeam) {
    matchIdsByTeam.set(teamId, new Set(ids.slice(0, lastNMatches)));
  }

  return perfs
    .filter((p) => matchIdsByTeam.get(p.teamId)?.has(p.matchId))
    .map((p) => ({
      playerId: p.playerId,
      playerName: p.player.name,
      teamId: p.teamId,
      starter: p.starter,
      minutes: p.minutes,
      goals: p.goals,
      assists: p.assists,
      shots: p.shots,
      shotsOnTarget: p.shotsOnTarget,
      yellowCards: p.yellowCards,
      redCards: p.redCards,
      matchId: p.matchId,
      kickoffAt: p.match.kickoffAt.toISOString(),
    }));
}

async function loadInjuries(teamIds: number[]): Promise<SeriInjuryNote[]> {
  const rows = await prisma.injury.findMany({
    where: {
      teamId: { in: teamIds },
      actualReturnDate: null,
    },
    select: {
      playerId: true,
      teamId: true,
      status: true,
      injuryType: true,
      player: { select: { name: true } },
    },
    take: 40,
  });
  return rows.map((r) => ({
    playerId: r.playerId,
    playerName: r.player.name,
    teamId: r.teamId,
    status: String(r.status),
    injuryType: r.injuryType,
  }));
}

async function loadRefereeSamples(
  refereeName: string | null,
  before: Date,
  limit = 20,
): Promise<SeriRefereeSample[]> {
  if (!refereeName?.trim()) return [];
  const cleaned = stripRefereeCountrySuffix(refereeName);
  const recent = await prisma.match.findMany({
    where: {
      status: "FINISHED",
      kickoffAt: { lt: before },
      referee: { not: null },
    },
    select: {
      id: true,
      kickoffAt: true,
      referee: true,
      homeTeam: { select: { name: true } },
      awayTeam: { select: { name: true } },
      teamStatistics: {
        select: { yellowCards: true, redCards: true, fouls: true },
      },
    },
    orderBy: { kickoffAt: "desc" },
    take: 400,
  });

  const matched: SeriRefereeSample[] = [];
  for (const m of recent) {
    if (!m.referee || !refereeNamesMatch(cleaned, m.referee)) continue;
    const yellow = m.teamStatistics.reduce((a, s) => a + (s.yellowCards ?? 0), 0);
    const red = m.teamStatistics.reduce((a, s) => a + (s.redCards ?? 0), 0);
    const fouls = m.teamStatistics.reduce((a, s) => a + (s.fouls ?? 0), 0);
    matched.push({
      matchId: m.id,
      kickoffAt: m.kickoffAt.toISOString(),
      yellowCards: yellow,
      redCards: red,
      fouls,
      homeTeam: m.homeTeam.name,
      awayTeam: m.awayTeam.name,
    });
    if (matched.length >= limit) break;
  }
  return matched;
}

export async function loadSeriNotlarForMatch(
  matchId: number,
  options?: {
    seasonYear?: number;
    scope?: SeriScope;
    lastN?: number;
  },
): Promise<SeriNotlarReport | null> {
  const seasonYear = options?.seasonYear ?? ACTIVE_SEASON_YEAR;
  const scope = options?.scope ?? "league";
  const lastN = options?.lastN ?? 12;

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      id: true,
      kickoffAt: true,
      homeTeamId: true,
      awayTeamId: true,
      referee: true,
      homeTeam: { select: { id: true, name: true } },
      awayTeam: { select: { id: true, name: true } },
    },
  });
  if (!match) return null;

  const before = match.kickoffAt;
  const teamIds = [match.homeTeamId, match.awayTeamId];
  const [rows, players, injuries, refereeSamples] = await Promise.all([
    loadFinishedForTeams(teamIds, before, seasonYear, lastN),
    loadPlayers(teamIds, before, seasonYear, 10),
    loadInjuries(teamIds),
    loadRefereeSamples(match.referee, before, 20),
  ]);

  const homeSamples = samplesForTeam(rows, match.homeTeamId, lastN);
  const awaySamples = samplesForTeam(rows, match.awayTeamId, lastN);
  const h2hSamples = homeSamples.filter((s) => s.opponentId === match.awayTeamId);

  const updatedAt =
    takeLast(
      [...homeSamples, ...awaySamples].map((s) => s.kickoffAt).sort(),
      1,
    )[0] ?? new Date().toISOString();

  return buildSeriNotlarReport({
    matchId: match.id,
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    homeTeam: match.homeTeam.name,
    awayTeam: match.awayTeam.name,
    homeSamples,
    awaySamples,
    h2hSamples,
    homePlayers: players.filter((p) => p.teamId === match.homeTeamId),
    awayPlayers: players.filter((p) => p.teamId === match.awayTeamId),
    injuries,
    refereeName: match.referee,
    refereeSamples,
    scope,
    updatedAt,
  });
}
