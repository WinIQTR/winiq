import { statsBombEventsToSpadl } from "./statsbomb-to-spadl";
import {
  sumPositiveXt,
  valueActionsWithFoundationXt,
} from "./xt-foundation";
import type {
  MemberVaepInsight,
  OfflineActionValueReport,
  StatsBombMatchSample,
} from "./types";

export function runOfflineVaepXtPipeline(
  sample: StatsBombMatchSample,
): OfflineActionValueReport {
  const actions = statsBombEventsToSpadl(sample);
  const xtActions = valueActionsWithFoundationXt(actions);

  return {
    sampleId: sample.sampleId,
    label: sample.label,
    spadlCount: actions.length,
    actions,
    xt: {
      framework: "xT",
      grid: "12x8_foundation",
      totalPositiveDelta: sumPositiveXt(xtActions),
      actions: xtActions,
    },
    vaep: {
      framework: "VAEP",
      status: "foundation_pending",
      reasonTr:
        "VAEP için eğitilmiş skor modeli henüz yok — yalnızca SPADL + xT temeli.",
      reasonEn:
        "No trained VAEP scoring model yet — SPADL + xT foundation only.",
    },
    disclaimerTr:
      "Çevrimdışı örnek / foundation grid. Canlı maçlara uydurma VAEP/xT yazılmaz. API-Football kotası kullanılmaz.",
    disclaimerEn:
      "Offline sample / foundation grid. No invented VAEP/xT on live matches. API-Football quota unused.",
  };
}

/**
 * Member gate: live WinIQ matches have no offline artifact → coming soon.
 * Only explicit offline sample mode may show numbers.
 */
export function memberVaepInsightForMatch(options: {
  /** When true, surface the bundled offline sample (admin/demo). */
  showOfflineSample?: boolean;
  sample?: StatsBombMatchSample | null;
}): MemberVaepInsight {
  if (options.showOfflineSample && options.sample) {
    return {
      kind: "offline_sample",
      titleTr: "VAEP/xT · çevrimdışı örnek",
      titleEn: "VAEP/xT · offline sample",
      report: runOfflineVaepXtPipeline(options.sample),
    };
  }

  return {
    kind: "unavailable",
    titleTr: "VAEP/xT içgörü yakında",
    titleEn: "VAEP/xT insight coming",
    bodyTr:
      "Bu maç için çevrimdışı StatsBomb olay akışı yok. Sahte VAEP/xT gösterilmez.",
    bodyEn:
      "No offline StatsBomb event stream for this match. Fake VAEP/xT is not shown.",
  };
}
