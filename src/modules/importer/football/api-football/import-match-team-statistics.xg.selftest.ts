import assert from "node:assert/strict";

/**
 * Pure parse helpers mirrored from the importer (keep in sync with
 * getStatistic / parseNumber behaviour for expected_goals keys).
 */
function normalizeType(value: string): string {
  return value.trim().toLowerCase();
}

function parseNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = value.replace("%", "").trim();
  if (!cleaned.length) return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function getStatistic(
  statistics: Array<{ type: string; value: number | string | null }>,
  type: string,
): number | string | null | undefined {
  const target = normalizeType(type);
  return statistics.find((item) => normalizeType(item.type) === target)?.value;
}

function readExpectedGoals(
  statistics: Array<{ type: string; value: number | string | null }>,
): number | null {
  return parseNumber(
    getStatistic(statistics, "expected_goals") ??
      getStatistic(statistics, "Expected Goals"),
  );
}

function run() {
  assert.equal(
    readExpectedGoals([
      { type: "Total Shots", value: 12 },
      { type: "expected_goals", value: "1.87" },
    ]),
    1.87,
  );
  assert.equal(
    readExpectedGoals([{ type: "Expected Goals", value: 2.1 }]),
    2.1,
  );
  assert.equal(
    readExpectedGoals([{ type: "Total Shots", value: 8 }]),
    null,
  );
  // xGOT / npxG / xPTS are not API-Football fixtures/statistics fields.
  assert.equal(
    readExpectedGoals([{ type: "npxG", value: 1.2 }]),
    null,
  );

  console.log("import-match-team-statistics.xg.selftest: ok");
}

run();
