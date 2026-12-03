import { filterSpecialListBySearch, type SpecialListCandidate } from "@/lib/special-list-shared";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function row(partial: {
  home: string;
  away: string;
  league: string;
  marketLabel?: string;
  selection?: string;
}): SpecialListCandidate {
  return {
    marketKey: "TEST",
    marketLabel: partial.marketLabel ?? "Match result",
    selection: partial.selection ?? "Home",
    probability: 60,
    fairOdds: 1.5,
    prediction: {
      matchId: 1,
      kickoffAt: new Date("2026-12-09T20:00:00.000Z"),
      status: "NS",
      leagueApiId: 1,
      leagueName: partial.league,
      homeTeam: partial.home,
      awayTeam: partial.away,
      homeTeamLogo: null,
      awayTeamLogo: null,
    } as unknown as SpecialListCandidate["prediction"],
  };
}

const rows = [
  row({ home: "Lens", away: "Bodo/Glimt", league: "UEFA Champions League", marketLabel: "Correct score", selection: "1-3" }),
  row({ home: "Galatasaray", away: "Fenerbahçe", league: "Süper Lig", marketLabel: "Over/Under", selection: "Over 2.5" }),
  row({ home: "Arsenal", away: "Chelsea", league: "Premier League", marketLabel: "Both teams to score", selection: "Yes" }),
];

assert(filterSpecialListBySearch(rows, "").length === 3, "empty query keeps all");
assert(filterSpecialListBySearch(rows, "  ").length === 3, "whitespace-only keeps all");

const byTeam = filterSpecialListBySearch(rows, "lens");
assert(byTeam.length === 1 && byTeam[0]!.prediction.homeTeam === "Lens", "team name");

const byLeague = filterSpecialListBySearch(rows, "süper");
assert(byLeague.length === 1 && byLeague[0]!.prediction.leagueName === "Süper Lig", "league name");

const byMarket = filterSpecialListBySearch(rows, "correct score");
assert(byMarket.length === 1 && byMarket[0]!.selection === "1-3", "market label");

const bySelection = filterSpecialListBySearch(rows, "over 2.5");
assert(bySelection.length === 1 && bySelection[0]!.prediction.homeTeam === "Galatasaray", "selection text");

assert(filterSpecialListBySearch(rows, "zzzz").length === 0, "no match");

console.log("special-list-search.selftest: ok");
