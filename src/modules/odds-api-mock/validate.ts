import {
  ODDS_API_MOCK_CONTRACT_VERSION,
  type ContractIssue,
  type ContractValidation,
  type OddsApiMockFixtureFile,
  type OddsApiSnapshotItem,
  type OddsApiSnapshotResponse,
} from "./types";

function issue(path: string, message: string): ContractIssue {
  return { path, message };
}

export function validateSnapshotItem(
  item: unknown,
  path: string,
): ContractIssue[] {
  const issues: ContractIssue[] = [];
  if (!item || typeof item !== "object") {
    return [issue(path, "item must be object")];
  }
  const row = item as Partial<OddsApiSnapshotItem>;
  if (typeof row.id !== "string" || !row.id) {
    issues.push(issue(`${path}.id`, "required string"));
  }
  if (typeof row.event_id !== "string" || !row.event_id) {
    issues.push(issue(`${path}.event_id`, "required string"));
  }
  if (typeof row.bookmaker !== "string" || !row.bookmaker) {
    issues.push(issue(`${path}.bookmaker`, "required string"));
  }
  if (typeof row.market_key !== "string" || !row.market_key) {
    issues.push(issue(`${path}.market_key`, "required string"));
  }
  if (typeof row.selection_name !== "string" || !row.selection_name) {
    issues.push(issue(`${path}.selection_name`, "required string"));
  }
  if (typeof row.odds !== "number" || !(row.odds > 1)) {
    issues.push(issue(`${path}.odds`, "decimal odds must be > 1"));
  }
  if (
    row.fair_odds != null &&
    (typeof row.fair_odds !== "number" || !(row.fair_odds > 1))
  ) {
    issues.push(issue(`${path}.fair_odds`, "fair_odds must be null or > 1"));
  }
  if (
    row.line != null &&
    (typeof row.line !== "number" || !Number.isFinite(row.line))
  ) {
    issues.push(issue(`${path}.line`, "line must be null or finite number"));
  }
  return issues;
}

export function validateSnapshotResponse(
  value: unknown,
): ContractValidation {
  const issues: ContractIssue[] = [];
  if (!value || typeof value !== "object") {
    return { ok: false, issues: [issue("$", "snapshot must be object")] };
  }
  const snap = value as Partial<OddsApiSnapshotResponse>;
  if (typeof snap.event_id !== "string" || !snap.event_id) {
    issues.push(issue("event_id", "required string"));
  }
  if (typeof snap.as_of_ts_ms !== "number" || !Number.isFinite(snap.as_of_ts_ms)) {
    issues.push(issue("as_of_ts_ms", "required number"));
  }
  if (!Array.isArray(snap.items)) {
    issues.push(issue("items", "required array"));
  } else {
    snap.items.forEach((item, index) => {
      issues.push(...validateSnapshotItem(item, `items[${index}]`));
    });
  }
  return { ok: issues.length === 0, issues };
}

export function validateMockFixture(value: unknown): ContractValidation {
  const issues: ContractIssue[] = [];
  if (!value || typeof value !== "object") {
    return { ok: false, issues: [issue("$", "fixture must be object")] };
  }
  const file = value as Partial<OddsApiMockFixtureFile>;
  if (!file.meta || typeof file.meta !== "object") {
    issues.push(issue("meta", "required object"));
  } else {
    if (file.meta.contractVersion !== ODDS_API_MOCK_CONTRACT_VERSION) {
      issues.push(
        issue(
          "meta.contractVersion",
          `expected ${ODDS_API_MOCK_CONTRACT_VERSION}`,
        ),
      );
    }
    if (file.meta.mode !== "mock") {
      issues.push(issue("meta.mode", 'expected "mock"'));
    }
    if (
      typeof file.meta.winiqMatchId !== "number" ||
      !Number.isInteger(file.meta.winiqMatchId)
    ) {
      issues.push(issue("meta.winiqMatchId", "required integer"));
    }
  }
  const snap = validateSnapshotResponse(file.snapshot);
  issues.push(...snap.issues.map((row) => issue(`snapshot.${row.path}`, row.message)));
  return { ok: issues.length === 0, issues };
}
