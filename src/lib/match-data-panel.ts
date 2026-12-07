import { resolveMatchWeatherBatch, type MatchWeatherSummary } from "@/lib/match-weather";
import { prisma } from "@/lib/prisma";

export {
  MATCH_DATA_UNAVAILABLE,
  normalizeDisplayProbabilities,
  pickFormWindow,
} from "@/lib/match-data-panel-shared";


export type MatchDataInjuryRow = {
  teamId: number;
  playerId: number;
  playerName: string;
  status: string;
  injuryType: string | null;
  source: string | null;
};

export type MatchDataLineupSide = {
  teamId: number;
  formation: string | null;
  status: string;
  isConfirmed: boolean;
  starterCount: number;
};

export type MatchDataPanelBundle = {
  matchId: number;
  kickoffAt: Date;
  leagueName: string;
  seasonYear: number;
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
  homeRestDays: number | null;
  awayRestDays: number | null;
  weather: MatchWeatherSummary | null;
  injuries: MatchDataInjuryRow[];
  lineups: MatchDataLineupSide[];
  dataQualityScore: number | null;
  dataQualityNote: string | null;
  sources: Array<{ label: string; fetchedAt: Date | null }>;
  generatedAt: Date;
};

function daysBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 86_400_000));
}

async function restDaysForTeam(
  teamId: number,
  before: Date,
): Promise<number | null> {
  const prior = await prisma.match.findFirst({
    where: {
      status: "FINISHED",
      kickoffAt: { lt: before },
      OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
    },
    orderBy: { kickoffAt: "desc" },
    select: { kickoffAt: true },
  });
  if (!prior) return null;
  return daysBetween(prior.kickoffAt, before);
}

/**
 * Extra match-page facts not already packed into prediction cards:
 * rest days, injuries, lineups, weather, data-quality snapshot timestamps.
 * Does not invent API-Football fields that were never stored.
 */
export async function loadMatchDataPanel(
  matchId: number,
  options?: { locale?: "tr" | "en" },
): Promise<MatchDataPanelBundle | null> {
  const locale = options?.locale ?? "tr";
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      homeTeam: { select: { id: true, name: true } },
      awayTeam: { select: { id: true, name: true } },
      season: { include: { league: { select: { name: true } } } },
      lineups: {
        include: {
          players: { where: { starter: true }, select: { id: true } },
        },
      },
      dataQualitySnapshots: {
        orderBy: { calculatedAt: "desc" },
        take: 1,
        select: {
          overallScore: true,
          warningMessages: true,
          missingFeatureKeys: true,
          calculatedAt: true,
          modelVersion: true,
        },
      },
      featureValues: {
        where: { feature: { key: "rest_days" } },
        take: 4,
        select: {
          teamId: true,
          numericValue: true,
          calculatedAt: true,
          feature: { select: { key: true } },
        },
      },
    },
  });
  if (!match) return null;

  const [homeRestFallback, awayRestFallback, injuryRows, weatherMap] =
    await Promise.all([
      restDaysForTeam(match.homeTeamId, match.kickoffAt),
      restDaysForTeam(match.awayTeamId, match.kickoffAt),
      prisma.injury.findMany({
        where: {
          actualReturnDate: null,
          OR: [
            { matchId },
            {
              teamId: { in: [match.homeTeamId, match.awayTeamId] },
              status: { in: ["INJURED", "DOUBTFUL", "RECOVERING"] },
            },
          ],
        },
        orderBy: { updatedAt: "desc" },
        take: 24,
        select: {
          teamId: true,
          playerId: true,
          status: true,
          injuryType: true,
          source: true,
          updatedAt: true,
          player: { select: { id: true, name: true } },
        },
      }),
      resolveMatchWeatherBatch(
        [
          {
            matchId: match.id,
            kickoffAt: match.kickoffAt,
            venueCity: match.venueCity,
          },
        ],
        { locale, maxFetches: 1 },
      ),
    ]);

  const restFromFeature = (teamId: number): number | null => {
    const row = match.featureValues.find((item) => item.teamId === teamId);
    if (
      !row ||
      row.numericValue == null ||
      !Number.isFinite(Number(row.numericValue))
    ) {
      return null;
    }
    return Math.round(Number(row.numericValue));
  };

  const quality = match.dataQualitySnapshots[0] ?? null;
  const featureFetchedAt =
    match.featureValues
      .map((row) => row.calculatedAt)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  const injuryFetchedAt =
    injuryRows.map((row) => row.updatedAt).sort((a, b) => b.getTime() - a.getTime())[0] ??
    null;

  const warningText = (() => {
    const raw = quality?.warningMessages;
    if (Array.isArray(raw) && raw.length) {
      return raw.map(String).slice(0, 3).join(" · ");
    }
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    const missing = quality?.missingFeatureKeys;
    if (Array.isArray(missing) && missing.length) {
      return `Missing features: ${missing.map(String).slice(0, 6).join(", ")}`;
    }
    return null;
  })();

  return {
    matchId: match.id,
    kickoffAt: match.kickoffAt,
    leagueName: match.season.league.name,
    seasonYear: match.season.year,
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    homeTeamName: match.homeTeam.name,
    awayTeamName: match.awayTeam.name,
    homeRestDays: restFromFeature(match.homeTeamId) ?? homeRestFallback,
    awayRestDays: restFromFeature(match.awayTeamId) ?? awayRestFallback,
    weather: weatherMap.get(match.id) ?? null,
    injuries: injuryRows.map((row) => ({
      teamId: row.teamId,
      playerId: row.playerId,
      playerName: row.player.name,
      status: row.status,
      injuryType: row.injuryType,
      source: row.source,
    })),
    lineups: match.lineups.map((row) => ({
      teamId: row.teamId,
      formation: row.formation,
      status: row.status,
      isConfirmed: row.isConfirmed,
      starterCount: row.players.length,
    })),
    dataQualityScore: quality?.overallScore ?? null,
    dataQualityNote: warningText,
    sources: [
      {
        label: "API-Football · fixtures / injuries / lineups",
        fetchedAt: injuryFetchedAt ?? match.updatedAt,
      },
      {
        label: "WinIQ · match features (rest_days)",
        fetchedAt: featureFetchedAt,
      },
      {
        label: "Open-Meteo · venue weather",
        fetchedAt: weatherMap.has(match.id) ? new Date() : null,
      },
      {
        label: quality?.modelVersion
          ? `WinIQ · data quality (${quality.modelVersion})`
          : "WinIQ · data quality snapshot",
        fetchedAt: quality?.calculatedAt ?? null,
      },
    ],
    generatedAt: new Date(),
  };
}
