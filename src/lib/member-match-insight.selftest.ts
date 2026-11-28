import { buildMatchFormTip } from "@/lib/member-match-insight";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const identity = (source: string) => source;

const streak = buildMatchFormTip(
  {
    homeTeam: "Alpha",
    awayTeam: "Beta",
    homeVenueResults: ["W", "W", "W", "W"],
    awayVenueResults: ["L", "L", "L"],
  },
  identity,
);
assert(streak != null && /Alpha won their last 4 home/.test(streak), "venue streak tip");

const marginal = buildMatchFormTip(
  {
    homeTeam: "Gamma",
    awayTeam: "Delta",
    homeRecentResults: ["W", "D", "W", "L"],
    homeRecentGd: [3, 0, 2, -1],
    awayRecentResults: ["L", "D", "L", "W"],
    awayRecentGd: [-3, 0, -2, 1],
  },
  identity,
);
assert(
  marginal != null && /Gamma won 2 of their last 4 matches by 2\+ goals/.test(marginal),
  "marginal GD tip when streak is thin",
);

assert(
  buildMatchFormTip({ homeTeam: "A", awayTeam: "B" }, identity) === null,
  "no form → null",
);

console.log("member-match-insight.selftest: ok");
