import assert from "node:assert/strict";

import {
  buildMatchNavKeepQuery,
  matchNavHref,
} from "@/lib/member-match-nav";

assert.equal(buildMatchNavKeepQuery({}), "");
assert.equal(buildMatchNavKeepQuery({ from: "member" }), "from=member");
assert.equal(buildMatchNavKeepQuery({ from: "special" }), "from=special");
assert.equal(
  buildMatchNavKeepQuery({ from: "special", range: "week", market: "DRAW" }),
  "from=special&range=week&market=DRAW",
);
assert.equal(
  buildMatchNavKeepQuery({ from: "special", range: "day", market: "ALL" }),
  "from=special",
);
assert.equal(matchNavHref(9430, ""), "/member/matches/9430");
assert.equal(
  matchNavHref(9430, "from=special&range=week"),
  "/member/matches/9430?from=special&range=week",
);

console.log("member-match-nav.selftest: ok");
