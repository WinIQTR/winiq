import type { CrosswalkEntity } from "./types";

/**
 * Curated Reep-style seed for WinIQ V1 covered competitions + club anchors.
 * api_football is the primary key; other providers optional for join paths.
 * Do not replace with bulk Reep CSV dumps (custom_ids / people are multi‑MB).
 */
export const CROSSWALK_SEED_VERSION =
  "2026.12.v1";

export const CROSSWALK_SEED: CrosswalkEntity[] = [
  // ── Competitions (api_football = TARGET_COMPETITIONS) ──
  {
    id: "winiq_comp_premier_league",
    kind: "competition",
    name: "Premier League",
    country: "England",
    aliases: ["EPL", "English Premier League"],
    externalIds: {
      api_football: "39",
      transfermarkt: "GB1",
      fbref: "9",
      wikidata: "Q9448",
      winiq: "comp:39",
    },
  },
  {
    id: "winiq_comp_la_liga",
    kind: "competition",
    name: "La Liga",
    country: "Spain",
    aliases: ["ESP", "Primera División", "LaLiga"],
    externalIds: {
      api_football: "140",
      transfermarkt: "ES1",
      fbref: "12",
      wikidata: "Q324867",
      winiq: "comp:140",
    },
  },
  {
    id: "winiq_comp_super_lig",
    kind: "competition",
    name: "Süper Lig",
    country: "Türkiye",
    aliases: ["TUR", "Turkish Super Lig", "Super Lig", "Trendyol Süper Lig"],
    externalIds: {
      api_football: "203",
      transfermarkt: "TR1",
      fbref: "26",
      wikidata: "Q485568",
      winiq: "comp:203",
    },
  },
  {
    id: "winiq_comp_serie_a",
    kind: "competition",
    name: "Serie A",
    country: "Italy",
    aliases: ["ITA", "Serie A TIM"],
    externalIds: {
      api_football: "135",
      transfermarkt: "IT1",
      fbref: "11",
      wikidata: "Q15804",
      winiq: "comp:135",
    },
  },
  {
    id: "winiq_comp_ligue_1",
    kind: "competition",
    name: "Ligue 1",
    country: "France",
    aliases: ["FRA", "Ligue 1 Uber Eats"],
    externalIds: {
      api_football: "61",
      transfermarkt: "FR1",
      fbref: "13",
      wikidata: "Q13394",
      winiq: "comp:61",
    },
  },
  {
    id: "winiq_comp_bundesliga",
    kind: "competition",
    name: "Bundesliga",
    country: "Germany",
    aliases: ["GER", "1. Bundesliga"],
    externalIds: {
      api_football: "78",
      transfermarkt: "L1",
      fbref: "20",
      wikidata: "Q82595",
      winiq: "comp:78",
    },
  },
  {
    id: "winiq_comp_ucl",
    kind: "competition",
    name: "UEFA Champions League",
    country: null,
    aliases: ["UCL", "Champions League", "Şampiyonlar Ligi"],
    externalIds: {
      api_football: "2",
      transfermarkt: "CL",
      fbref: "8",
      wikidata: "Q18764",
      winiq: "comp:2",
    },
  },
  {
    id: "winiq_comp_uel",
    kind: "competition",
    name: "UEFA Europa League",
    country: null,
    aliases: ["UEL", "Europa League", "Avrupa Ligi"],
    externalIds: {
      api_football: "3",
      transfermarkt: "EL",
      fbref: "19",
      wikidata: "Q18711",
      winiq: "comp:3",
    },
  },
  {
    id: "winiq_comp_uecl",
    kind: "competition",
    name: "UEFA Europa Conference League",
    country: null,
    aliases: ["UECL", "Conference League", "Konferans Ligi"],
    externalIds: {
      api_football: "848",
      transfermarkt: "ECL",
      winiq: "comp:848",
    },
  },

  // ── Türkiye (Süper Lig anchors) ──
  {
    id: "winiq_team_galatasaray",
    kind: "team",
    name: "Galatasaray",
    country: "Türkiye",
    aliases: ["Galatasaray SK", "Gala", "GS", "Cimbom"],
    externalIds: {
      api_football: "645",
      transfermarkt: "141",
      clubelo: "Galatasaray",
      winiq: "team:645",
    },
  },
  {
    id: "winiq_team_fenerbahce",
    kind: "team",
    name: "Fenerbahçe",
    country: "Türkiye",
    aliases: ["Fenerbahce", "Fener", "FB", "Fenerbahçe SK"],
    externalIds: {
      api_football: "611",
      transfermarkt: "36",
      clubelo: "Fenerbahce",
      winiq: "team:611",
    },
  },
  {
    id: "winiq_team_besiktas",
    kind: "team",
    name: "Beşiktaş",
    country: "Türkiye",
    aliases: ["Besiktas", "BJK", "Beşiktaş JK"],
    externalIds: {
      api_football: "549",
      transfermarkt: "114",
      clubelo: "Besiktas",
      winiq: "team:549",
    },
  },
  {
    id: "winiq_team_trabzonspor",
    kind: "team",
    name: "Trabzonspor",
    country: "Türkiye",
    aliases: ["TS", "Trabzon"],
    externalIds: {
      api_football: "998",
      transfermarkt: "449",
      clubelo: "Trabzonspor",
      winiq: "team:998",
    },
  },
  {
    id: "winiq_team_basaksehir",
    kind: "team",
    name: "İstanbul Başakşehir",
    country: "Türkiye",
    aliases: ["Basaksehir", "Istanbul Basaksehir", "IBFK", "Başakşehir"],
    externalIds: {
      api_football: "564",
      transfermarkt: "22680",
      winiq: "team:564",
    },
  },

  // ── England ──
  {
    id: "winiq_team_man_utd",
    kind: "team",
    name: "Manchester United",
    country: "England",
    aliases: ["Man United", "Man Utd", "Manchester Utd", "MUFC"],
    externalIds: {
      api_football: "33",
      transfermarkt: "985",
      clubelo: "ManUnited",
      winiq: "team:33",
    },
  },
  {
    id: "winiq_team_man_city",
    kind: "team",
    name: "Manchester City",
    country: "England",
    aliases: ["Man City", "Manchester City FC", "MCFC"],
    externalIds: {
      api_football: "50",
      transfermarkt: "281",
      clubelo: "ManCity",
      winiq: "team:50",
    },
  },
  {
    id: "winiq_team_liverpool",
    kind: "team",
    name: "Liverpool",
    country: "England",
    aliases: ["Liverpool FC", "LFC"],
    externalIds: {
      api_football: "40",
      transfermarkt: "31",
      clubelo: "Liverpool",
      winiq: "team:40",
    },
  },
  {
    id: "winiq_team_arsenal",
    kind: "team",
    name: "Arsenal",
    country: "England",
    aliases: ["Arsenal FC", "The Gunners"],
    externalIds: {
      api_football: "42",
      transfermarkt: "11",
      clubelo: "Arsenal",
      winiq: "team:42",
    },
  },
  {
    id: "winiq_team_chelsea",
    kind: "team",
    name: "Chelsea",
    country: "England",
    aliases: ["Chelsea FC", "CFC"],
    externalIds: {
      api_football: "49",
      transfermarkt: "631",
      clubelo: "Chelsea",
      winiq: "team:49",
    },
  },
  {
    id: "winiq_team_tottenham",
    kind: "team",
    name: "Tottenham Hotspur",
    country: "England",
    aliases: ["Tottenham", "Spurs", "THFC"],
    externalIds: {
      api_football: "47",
      transfermarkt: "148",
      clubelo: "Tottenham",
      winiq: "team:47",
    },
  },

  // ── Spain ──
  {
    id: "winiq_team_real_madrid",
    kind: "team",
    name: "Real Madrid",
    country: "Spain",
    aliases: ["Real Madrid CF", "Madrid", "Los Blancos"],
    externalIds: {
      api_football: "541",
      transfermarkt: "418",
      clubelo: "RealMadrid",
      winiq: "team:541",
    },
  },
  {
    id: "winiq_team_barcelona",
    kind: "team",
    name: "Barcelona",
    country: "Spain",
    aliases: ["FC Barcelona", "Barça", "Barca"],
    externalIds: {
      api_football: "529",
      transfermarkt: "131",
      clubelo: "Barcelona",
      winiq: "team:529",
    },
  },
  {
    id: "winiq_team_atletico",
    kind: "team",
    name: "Atletico Madrid",
    country: "Spain",
    aliases: ["Atlético Madrid", "Atletico de Madrid", "Atleti", "ATM"],
    externalIds: {
      api_football: "530",
      transfermarkt: "13",
      clubelo: "Atletico",
      winiq: "team:530",
    },
  },

  // ── Italy ──
  {
    id: "winiq_team_juventus",
    kind: "team",
    name: "Juventus",
    country: "Italy",
    aliases: ["Juventus FC", "Juve"],
    externalIds: {
      api_football: "496",
      transfermarkt: "506",
      clubelo: "Juventus",
      winiq: "team:496",
    },
  },
  {
    id: "winiq_team_inter",
    kind: "team",
    name: "Inter",
    country: "Italy",
    aliases: ["Inter Milan", "FC Internazionale", "Internazionale", "Nerazzurri"],
    externalIds: {
      api_football: "505",
      transfermarkt: "46",
      clubelo: "Inter",
      winiq: "team:505",
    },
  },
  {
    id: "winiq_team_milan",
    kind: "team",
    name: "AC Milan",
    country: "Italy",
    aliases: ["Milan", "A.C. Milan", "Rossoneri"],
    externalIds: {
      api_football: "489",
      transfermarkt: "5",
      clubelo: "Milan",
      winiq: "team:489",
    },
  },

  // ── Germany ──
  {
    id: "winiq_team_bayern",
    kind: "team",
    name: "Bayern Munich",
    country: "Germany",
    aliases: ["Bayern München", "Bayern Munchen", "FC Bayern", "Bayern"],
    externalIds: {
      api_football: "157",
      transfermarkt: "27",
      clubelo: "Bayern",
      winiq: "team:157",
    },
  },
  {
    id: "winiq_team_dortmund",
    kind: "team",
    name: "Borussia Dortmund",
    country: "Germany",
    aliases: ["Dortmund", "BVB", "Borussia Dortmund 09"],
    externalIds: {
      api_football: "165",
      transfermarkt: "16",
      clubelo: "Dortmund",
      winiq: "team:165",
    },
  },

  // ── France ──
  {
    id: "winiq_team_psg",
    kind: "team",
    name: "Paris Saint Germain",
    country: "France",
    aliases: ["Paris Saint-Germain", "PSG", "Paris SG"],
    externalIds: {
      api_football: "85",
      transfermarkt: "583",
      clubelo: "ParisSG",
      winiq: "team:85",
    },
  },
  {
    id: "winiq_team_marseille",
    kind: "team",
    name: "Olympique Marseille",
    country: "France",
    aliases: ["Marseille", "OM", "Olympique de Marseille"],
    externalIds: {
      api_football: "81",
      transfermarkt: "244",
      clubelo: "Marseille",
      winiq: "team:81",
    },
  },
];
