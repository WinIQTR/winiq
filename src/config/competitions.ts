export type CompetitionKind =
  | "DOMESTIC_LEAGUE"
  | "EUROPEAN_CUP";

export type TargetCompetition = {
  apiId: number;

  name: string;
  shortName: string;

  country: string | null;

  kind: CompetitionKind;

  priority: number;

  enabled: boolean;
};

/*
 * V1 COMPETITION SCOPE = günlük maç listesi kapsamı
 *
 * Gün görünümü (Önerilen · Tümü) bu listedeki liglerin
 * o İstanbul günündeki TÜM maçlarını eksiksiz gösterir.
 *
 * Chip order (first → last):
 * EPL → La Liga → Bundesliga → Serie A → Ligue 1 →
 * Süper Lig → UCL → UEL → UECL
 *
 * Yeni bir lig eklemek gerektiğinde importer / prediction /
 * learning dosyalarına dokunmak yerine yalnızca bu listeye
 * ekleme yapılacaktır.
 */
export const TARGET_COMPETITIONS:
  readonly TargetCompetition[] = [
  {
    apiId: 39,

    name:
      "Premier League",

    shortName:
      "EPL",

    country:
      "England",

    kind:
      "DOMESTIC_LEAGUE",

    priority:
      1,

    enabled:
      true,
  },

{
  apiId: 140,

  name:
    "La Liga",

  shortName:
    "ESP",

  country:
    "Spain",

  kind:
    "DOMESTIC_LEAGUE",

  priority:
    2,

  enabled:
    true,
},

  {
    apiId: 78,

    name:
      "Bundesliga",

    shortName:
      "GER",

    country:
      "Germany",

    kind:
      "DOMESTIC_LEAGUE",

    priority:
      3,

    enabled:
      true,
  },

  {
    apiId: 135,

    name:
      "Serie A",

    shortName:
      "ITA",

    country:
      "Italy",

    kind:
      "DOMESTIC_LEAGUE",

    priority:
      4,

    enabled:
      true,
  },

{
  apiId: 61,

  name:
    "Ligue 1",

  shortName:
    "FRA",

  country:
    "France",

  kind:
    "DOMESTIC_LEAGUE",

  priority:
    5,

  enabled:
    true,
},

  {
    apiId: 203,

    name:
      "Süper Lig",

    shortName:
      "TUR",

    country:
      "Türkiye",

    kind:
      "DOMESTIC_LEAGUE",

    priority:
      6,

    enabled:
      true,
  },

  {
    apiId: 2,

    name:
      "UEFA Champions League",

    shortName:
      "UCL",

    country:
      null,

    kind:
      "EUROPEAN_CUP",

    priority:
      7,

    enabled:
      true,
  },

  {
    apiId: 3,

    name:
      "UEFA Europa League",

    shortName:
      "UEL",

    country:
      null,

    kind:
      "EUROPEAN_CUP",

    priority:
      8,

    enabled:
      true,
  },

  {
    apiId: 848,

    name:
      "UEFA Conference League",

    shortName:
      "UECL",

    country:
      null,

    kind:
      "EUROPEAN_CUP",

    priority:
      9,

    enabled:
      true,
  },
] as const;

export const ACTIVE_COMPETITIONS =
  TARGET_COMPETITIONS
    .filter(
      (
        competition,
      ) =>
        competition.enabled,
    )
    .sort(
      (
        left,
        right,
      ) =>
        left.priority -
        right.priority,
    );

/** Default selected league for member hubs / directory chips (Premier League). */
export const DEFAULT_COMPETITION_API_ID =
  ACTIVE_COMPETITIONS[0]?.apiId ?? 39;

export const ACTIVE_COMPETITION_API_IDS =
  ACTIVE_COMPETITIONS.map(
    (
      competition,
    ) =>
      competition.apiId,
  );

/** Same ids as ACTIVE — explicit name for day-complete fixture listing. */
export const DAY_LIST_COMPETITION_API_IDS =
  ACTIVE_COMPETITION_API_IDS;

export function getCompetitionByApiId(
  apiId: number,
): TargetCompetition | null {
  return (
    TARGET_COMPETITIONS.find(
      (
        competition,
      ) =>
        competition.apiId ===
        apiId,
    ) ??
    null
  );
}

export function isTargetCompetition(
  apiId: number,
): boolean {
  return (
    ACTIVE_COMPETITION_API_IDS.includes(
      apiId,
    )
  );
}

export function getDomesticCompetitions():
  TargetCompetition[] {
  return (
    ACTIVE_COMPETITIONS.filter(
      (
        competition,
      ) =>
        competition.kind ===
        "DOMESTIC_LEAGUE",
    )
  );
}

export function getEuropeanCompetitions():
  TargetCompetition[] {
  return (
    ACTIVE_COMPETITIONS.filter(
      (
        competition,
      ) =>
        competition.kind ===
        "EUROPEAN_CUP",
    )
  );
}

/** Sort DB league rows to match ACTIVE_COMPETITIONS chip order. */
export function sortLeaguesByCompetitionPriority<
  T extends { apiId: number; name: string },
>(leagues: T[]): T[] {
  const order = new Map(
    ACTIVE_COMPETITIONS.map((item, index) => [item.apiId, index]),
  );
  return [...leagues].sort((left, right) => {
    const leftRank = order.get(left.apiId);
    const rightRank = order.get(right.apiId);
    if (leftRank != null && rightRank != null) return leftRank - rightRank;
    if (leftRank != null) return -1;
    if (rightRank != null) return 1;
    return left.name.localeCompare(right.name, "tr");
  });
}