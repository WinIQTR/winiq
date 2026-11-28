import {
  accumulateMatchGameState,
  buildGameStateTip,
  buildScoreFlow,
  emptyTeamGameStateTotals,
  flagsFromScoreFlow,
  isCountingGoalEvent,
  pointsPerMatch,
  scoringTeamIdForEvent,
} from "@/lib/game-state-resilience";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(isCountingGoalEvent("Goal", "Normal Goal"), "normal goal counts");
assert(isCountingGoalEvent("Goal", "Penalty"), "penalty counts");
assert(!isCountingGoalEvent("Goal", "Missed Penalty"), "missed penalty skipped");
assert(!isCountingGoalEvent("Card", "Yellow Card"), "card skipped");

assert(
  scoringTeamIdForEvent(
    { teamId: 1, elapsed: 10, type: "Goal", detail: "Own Goal" },
    1,
    2,
  ) === 2,
  "own goal → opponent",
);

const flow = buildScoreFlow(
  [
    { teamId: 2, elapsed: 12, type: "Goal", detail: "Normal Goal", id: 1 },
    { teamId: 1, elapsed: 55, type: "Goal", detail: "Normal Goal", id: 2 },
    { teamId: 1, elapsed: 70, type: "Goal", detail: "Normal Goal", id: 3 },
  ],
  1,
  2,
);
assert(flow.length === 3, "three scoring events");
assert(flow[0]!.home === 0 && flow[0]!.away === 1, "away leads first");
assert(flow[2]!.home === 2 && flow[2]!.away === 1, "home comes back");

const flags = flagsFromScoreFlow(flow);
assert(
  flags.homeTrailed && flags.awayLed && flags.homeLed && flags.awayTrailed,
  "both sides trail and lead across the comeback",
);

const home = emptyTeamGameStateTotals(1);
const away = emptyTeamGameStateTotals(2);
accumulateMatchGameState({
  events: [
    { teamId: 2, elapsed: 12, type: "Goal", detail: "Normal Goal", id: 1 },
    { teamId: 1, elapsed: 55, type: "Goal", detail: "Normal Goal", id: 2 },
    { teamId: 1, elapsed: 70, type: "Goal", detail: "Normal Goal", id: 3 },
  ],
  homeTeamId: 1,
  awayTeamId: 2,
  homeScore: 2,
  awayScore: 1,
  homeTotals: home,
  awayTotals: away,
});
assert(home.matchesTrailed === 1 && home.pointsAfterTrail === 3, "home comeback win");
assert(away.matchesLed === 1 && away.pointsAfterLead === 0, "away blew lead");
assert(pointsPerMatch(3, 1) === 3, "ppm");

const tip = buildGameStateTip(
  "Alpha",
  {
    ...emptyTeamGameStateTotals(1),
    matchesTrailed: 4,
    pointsAfterTrail: 8,
    winsAfterTrail: 2,
    drawsAfterTrail: 2,
  },
  (s) => s,
);
assert(tip != null && /Alpha average 2.00 pts when trailing/.test(tip), "trail tip");

console.log("game-state-resilience.selftest: ok");
