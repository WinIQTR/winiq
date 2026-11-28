import {
  buildApiFootballCacheKey,
  clearApiFootballCache,
  getApiFootballCacheStats,
} from "./client";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

clearApiFootballCache();

const keyA = buildApiFootballCacheKey("coachs", { team: 33 });
const keyB = buildApiFootballCacheKey("coachs", { team: "33" });
const keyC = buildApiFootballCacheKey("coachs", { team: 40 });
const keyD = buildApiFootballCacheKey("/coachs/", { team: 33 });

assert(keyA === "coachs?team=33", `unexpected keyA: ${keyA}`);
assert(keyA === keyB, "string/number params must share a cache key");
assert(keyA === keyD, "leading/trailing slashes must normalize");
assert(keyA !== keyC, "different teams must not collide");

const sorted = buildApiFootballCacheKey("transfers", { team: 33, foo: 1 });
assert(
  sorted === "transfers?foo=1&team=33",
  `params must sort lexicographically: ${sorted}`,
);

const stats = getApiFootballCacheStats();
assert(stats.entries === 0, "cache should start empty after clear");
assert(typeof stats.ttlMs === "number", "ttlMs must be numeric");

console.log(
  JSON.stringify(
    {
      ok: true,
      keys: { keyA, keyC, sorted },
      stats,
    },
    null,
    2,
  ),
);
