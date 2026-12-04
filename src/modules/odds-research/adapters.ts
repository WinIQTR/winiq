/**
 * Extra odds providers must implement this adapter.
 * Only API-Football is wired today; extra providers are opt-in via env names
 * (no real keys in repo).
 *
 * odds-api OpenAPI mock lives in `@/modules/odds-api-mock` (`ODDS_API_MOCK=1`)
 * for contract/harness tests — not a paid live vendor. Production quotes stay
 * API-Football + Neon.
 */

import type { OddsQuote } from "./types";

export type OddsProviderAdapter = {
  readonly id: string;
  readonly displayName: string;
  /**
   * Fetch raw odds for a fixture. Implementations must never log secrets.
   * Keys come from server env only.
   */
  fetchFixtureQuotes(options: {
    matchId: number;
    fixtureApiId: number;
    apiKey: string;
    baseUrl: string;
  }): Promise<OddsQuote[]>;
};

export const API_FOOTBALL_PROVIDER_ID = "API_FOOTBALL";

/** Test/harness provider id — see `src/modules/odds-api-mock`. */
export const ODDS_API_MOCK_PROVIDER_ID = "ODDS_API_MOCK";

/**
 * Optional second provider env names (values never committed):
 * ODDS_PROVIDER_EXTRA_ID
 * ODDS_PROVIDER_EXTRA_BASE_URL
 * ODDS_PROVIDER_EXTRA_KEY
 */
export function resolveExtraProviderEnv(): {
  id: string | null;
  baseUrl: string | null;
  configured: boolean;
} {
  const id = process.env.ODDS_PROVIDER_EXTRA_ID?.trim() || null;
  const baseUrl = process.env.ODDS_PROVIDER_EXTRA_BASE_URL?.trim() || null;
  const keyPresent = Boolean(process.env.ODDS_PROVIDER_EXTRA_KEY?.trim());
  return {
    id,
    baseUrl,
    configured: Boolean(id && baseUrl && keyPresent),
  };
}
