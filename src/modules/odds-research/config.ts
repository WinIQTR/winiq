import type { OddsResearchConfig } from "./types";

/** Serious |% fark| for top “Kaçırma” gold highlights (above normal sapma eşiği). */
export const DEFAULT_DONT_MISS_THRESHOLD_PCT = 10;

export const DEFAULT_ODDS_RESEARCH_CONFIG: OddsResearchConfig = {
  minBookmakers: 5,
  comparableWindowMs: 6 * 60 * 60 * 1000, // 6h same-sample window
  maximumCaptureAgeMinutes: 390,
  deviationLabelThresholdPct: 3,
  /** Serious deviation for top “Kaçırma” gold cards — above normal sapma eşiği. */
  dontMissThresholdPct: DEFAULT_DONT_MISS_THRESHOLD_PCT,
};

export const THEORETICAL_ARB_DISCLOSURE =
  "Teorik arbitraj adayıdır. Limitler, oran değişimleri, hesap kısıtları, komisyon ve uygulanabilirlik garanti edilmez. Yatırım, kupon veya bahis yerleştirme yapılmaz.";

export const INSUFFICIENT_BOOKS_MESSAGE =
  "Karşılaştırma için yeterli oran kaynağı yok";

export const STALE_MESSAGE = "Güncel değil";

export const NO_COVERAGE_MESSAGE =
  "Bu lig / sezon için API-Football oran kapsamı yok veya henüz oran alınamadı";

export function resolveOddsResearchConfig(
  overrides?: Partial<OddsResearchConfig>,
): OddsResearchConfig {
  const minFromEnv = Number.parseInt(
    process.env.ODDS_RESEARCH_MIN_BOOKMAKERS ?? "",
    10,
  );
  const thresholdFromEnv = Number.parseFloat(
    process.env.ODDS_RESEARCH_DEVIATION_THRESHOLD_PCT ?? "",
  );
  const dontMissFromEnv = Number.parseFloat(
    process.env.ODDS_RESEARCH_DONT_MISS_PCT ?? "",
  );

  const base: OddsResearchConfig = {
    ...DEFAULT_ODDS_RESEARCH_CONFIG,
    ...(Number.isInteger(minFromEnv) && minFromEnv > 0
      ? { minBookmakers: minFromEnv }
      : {}),
    ...(Number.isFinite(thresholdFromEnv) && thresholdFromEnv >= 0
      ? { deviationLabelThresholdPct: thresholdFromEnv }
      : {}),
    ...(Number.isFinite(dontMissFromEnv) && dontMissFromEnv > 0
      ? { dontMissThresholdPct: dontMissFromEnv }
      : {}),
    ...overrides,
  };

  // Keep “Kaçırma” strictly above normal oran sapması eşiği when both resolve.
  if (base.dontMissThresholdPct <= base.deviationLabelThresholdPct) {
    base.dontMissThresholdPct = Math.max(
      DEFAULT_DONT_MISS_THRESHOLD_PCT,
      base.deviationLabelThresholdPct + 5,
    );
  }

  return base;
}
