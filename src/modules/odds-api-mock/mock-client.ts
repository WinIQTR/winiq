import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { validateMockFixture } from "./validate";
import type { OddsApiMockFixtureFile } from "./types";

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));

export const DEFAULT_MOCK_FIXTURE_PATH = join(
  MODULE_DIR,
  "fixtures",
  "event-odds-snapshot.json",
);

/**
 * Mock mode flag inspired by odds-api `ODDS_API_MOCK=1`.
 * Never opens a network socket — fixture JSON only.
 */
export function isOddsApiMockMode(
  env: { readonly [key: string]: string | undefined } = process.env,
): boolean {
  const raw = env.ODDS_API_MOCK?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

export function loadOddsApiMockFixture(
  path = DEFAULT_MOCK_FIXTURE_PATH,
): OddsApiMockFixtureFile {
  const raw = readFileSync(path, "utf8");
  const parsed = JSON.parse(raw) as unknown;
  const validation = validateMockFixture(parsed);
  if (!validation.ok) {
    const detail = validation.issues
      .slice(0, 8)
      .map((row) => `${row.path}: ${row.message}`)
      .join("; ");
    throw new Error(`Invalid odds-api mock fixture (${path}): ${detail}`);
  }
  return parsed as OddsApiMockFixtureFile;
}

/**
 * Drop-in fetch for tests: returns the bundled snapshot JSON envelope.
 * Throws if mock mode is off (guards against accidental “live” calls).
 */
export async function mockFetchEventOddsSnapshot(options?: {
  eventId?: string;
  env?: { readonly [key: string]: string | undefined };
  fixturePath?: string;
}): Promise<OddsApiMockFixtureFile> {
  const env = options?.env ?? process.env;
  if (!isOddsApiMockMode(env) && env.ODDS_API_MOCK_FORCE !== "1") {
    throw new Error(
      "odds-api mock client refused: set ODDS_API_MOCK=1 (no paid odds vendor)",
    );
  }
  const fixture = loadOddsApiMockFixture(options?.fixturePath);
  if (options?.eventId && options.eventId !== fixture.snapshot.event_id) {
    throw new Error(
      `Mock fixture event_id mismatch: wanted ${options.eventId}, got ${fixture.snapshot.event_id}`,
    );
  }
  return fixture;
}
