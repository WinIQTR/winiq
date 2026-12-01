import assert from "node:assert/strict";

import {
  COUPON_MIN_LEG_ODDS,
  marketFamilyOf,
  passesCorrelationGate,
  passesExpectedGoalsGate,
  passesHistoricalGate,
  passesMinLegOdds,
  passesMarketEdgeGate,
} from "@/lib/coupon-trust-filters";

function run() {
  assert.equal(COUPON_MIN_LEG_ODDS, 1.24);
  assert.equal(passesMinLegOdds(1.23), false);
  assert.equal(passesMinLegOdds(1.24), true);
  assert.equal(marketFamilyOf("total_goals_over_2.5"), "TOTAL_GOALS");
  assert.equal(marketFamilyOf("match_result_home"), "MATCH_RESULT");
  assert.equal(
    passesCorrelationGate([
      { marketKey: "total_goals_over_2.5", selection: "OVER" },
      { marketKey: "total_goals_over_2.5", selection: "OVER", leagueApiId: 2 },
    ]),
    false,
  );
  assert.equal(
    passesCorrelationGate([
      { marketKey: "match_result_home", selection: "HOME", leagueApiId: 39 },
      { marketKey: "total_goals_over_2.5", selection: "OVER", leagueApiId: 140 },
    ]),
    true,
  );
  assert.equal(
    passesExpectedGoalsGate({
      marketKey: "total_goals_over_2.5",
      selection: "OVER",
      expectedHomeGoals: 0.8,
      expectedAwayGoals: 0.7,
    }),
    false,
  );
  assert.equal(
    passesHistoricalGate({ hitRate: 40, samples: 12, strict: true }),
    false,
  );
  assert.equal(passesMarketEdgeGate(-1, true), false);
  assert.equal(passesMarketEdgeGate(1.5, true), true);
  console.log("coupon-trust-filters.selftest: ok");
}

run();
