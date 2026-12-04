import {
  OU_CHECKLIST_LINES,
  type OuChecklistInput,
  type OuChecklistItem,
  type OuChecklistItemStatus,
  type OuFeatureChecklistReport,
  type OuLineSignal,
  type OuSide,
} from "./types";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function strengthFromProb(prob01: number): OuLineSignal["strength"] {
  if (prob01 <= 0) return "unavailable";
  if (prob01 >= 0.7) return "strong";
  if (prob01 >= 0.58) return "moderate";
  if (prob01 >= 0.52) return "slight";
  return "slight";
}

function item(
  key: string,
  labelTr: string,
  labelEn: string,
  status: OuChecklistItemStatus,
  detailTr: string,
): OuChecklistItem {
  return { key, labelTr, labelEn, status, detailTr };
}

function expectedTotalOf(input: OuChecklistInput): number | null {
  if (
    input.expectedHomeGoals == null ||
    input.expectedAwayGoals == null ||
    !Number.isFinite(input.expectedHomeGoals) ||
    !Number.isFinite(input.expectedAwayGoals)
  ) {
    return null;
  }
  return round1(input.expectedHomeGoals + input.expectedAwayGoals);
}

function checklistForLine(
  input: OuChecklistInput,
  line: number,
  side: OuSide,
  overProb: number,
  expectedTotal: number | null,
): OuChecklistItem[] {
  const items: OuChecklistItem[] = [];
  const leanOver = side === "over";

  // 1) Model line probability
  const modelP = leanOver ? overProb : 1 - overProb;
  items.push(
    item(
      "model_line",
      "Model çizgi olasılığı",
      "Model line probability",
      modelP >= 0.58 ? "pass" : modelP >= 0.52 ? "warn" : "fail",
      `${leanOver ? "Üst" : "Alt"} ${line.toFixed(1)} · %${(modelP * 100).toFixed(0)}`,
    ),
  );

  // 2) Expected total vs line (AIFootballPredictions-style λ signal)
  if (expectedTotal != null) {
    const gap = leanOver
      ? expectedTotal - line
      : line - expectedTotal;
    items.push(
      item(
        "xg_total",
        "Beklenen toplam gol",
        "Expected total goals",
        gap >= 0.35 ? "pass" : gap >= 0.1 ? "warn" : "fail",
        `λ≈${expectedTotal.toFixed(1)} · çizgi ${line.toFixed(1)} · fark ${gap >= 0 ? "+" : ""}${gap.toFixed(1)}`,
      ),
    );
  } else {
    items.push(
      item(
        "xg_total",
        "Beklenen toplam gol",
        "Expected total goals",
        "unknown",
        "Beklenen gol yok",
      ),
    );
  }

  // 3) Combined attack (home scored + away conceded proxies)
  const attack =
    input.homeGoalsScoredPerGame != null && input.awayGoalsConcededPerGame != null
      ? round1(
          (input.homeGoalsScoredPerGame + input.awayGoalsConcededPerGame) / 2,
        )
      : null;
  const defenseLeak =
    input.awayGoalsScoredPerGame != null && input.homeGoalsConcededPerGame != null
      ? round1(
          (input.awayGoalsScoredPerGame + input.homeGoalsConcededPerGame) / 2,
        )
      : null;
  const combined =
    attack != null && defenseLeak != null
      ? round1((attack + defenseLeak) / 2)
      : attack ?? defenseLeak;
  if (combined != null) {
    const gap = leanOver ? combined - line : line - combined;
    items.push(
      item(
        "form_attack",
        "Form gol temposu",
        "Form goal tempo",
        gap >= 0.25 ? "pass" : gap >= 0 ? "warn" : "fail",
        `Tempo≈${combined.toFixed(1)} / çizgi ${line.toFixed(1)}`,
      ),
    );
  } else {
    items.push(
      item(
        "form_attack",
        "Form gol temposu",
        "Form goal tempo",
        "unknown",
        "Form gol ortalaması yok",
      ),
    );
  }

  // 4) Historical Over 2.5 % (primary training target in source project)
  const homeO = input.homeOver25Rate;
  const awayO = input.awayOver25Rate;
  if (homeO != null || awayO != null) {
    const avg =
      homeO != null && awayO != null
        ? round1((homeO + awayO) / 2)
        : round1(homeO ?? awayO ?? 0);
    const favorsOver = avg >= 55;
    const favorsUnder = avg <= 45;
    let status: OuChecklistItemStatus = "warn";
    if (leanOver && favorsOver) status = "pass";
    else if (!leanOver && favorsUnder) status = "pass";
    else if (leanOver && favorsUnder) status = "fail";
    else if (!leanOver && favorsOver) status = "fail";
    items.push(
      item(
        "hist_o25",
        "Tarihsel 2.5 Üst %",
        "Historical Over 2.5 %",
        status,
        `Ort. 2.5 Üst %${avg.toFixed(0)} (ev/dep form)`,
      ),
    );
  } else {
    items.push(
      item(
        "hist_o25",
        "Tarihsel 2.5 Üst %",
        "Historical Over 2.5 %",
        "unknown",
        "Tarihsel O/U oranı yok",
      ),
    );
  }

  // 5) Separation from coin-flip (shortlist hygiene)
  const edge = Math.abs(overProb - 0.5);
  items.push(
    item(
      "separation",
      "Yön ayrımı",
      "Direction separation",
      edge >= 0.12 ? "pass" : edge >= 0.06 ? "warn" : "fail",
      `P(Üst)−0.5 = ${overProb >= 0.5 ? "+" : ""}${((overProb - 0.5) * 100).toFixed(0)} pp`,
    ),
  );

  return items;
}

export function buildOuFeatureChecklist(
  input: OuChecklistInput,
): OuFeatureChecklistReport {
  const expectedTotal = expectedTotalOf(input);
  const lines: OuLineSignal[] = [];

  for (const line of OU_CHECKLIST_LINES) {
    const market = input.lineMarkets.find((row) => row.line === line);
    const overProb = clamp01(market?.overProb ?? 0);
    const underProb = clamp01(
      market?.underProb ?? (market ? 1 - overProb : 0),
    );
    if (!market || (overProb <= 0 && underProb <= 0)) {
      lines.push({
        line,
        side: "over",
        probability: 0,
        oppositeProbability: 0,
        strength: "unavailable",
        checklist: [
          item(
            "model_line",
            "Model çizgi olasılığı",
            "Model line probability",
            "unknown",
            "Bu çizgi için model olasılığı yok",
          ),
        ],
        passCount: 0,
        warnCount: 0,
        shortlistEligible: false,
      });
      continue;
    }

    const side: OuSide = overProb >= underProb ? "over" : "under";
    const probability = (side === "over" ? overProb : underProb) * 100;
    const oppositeProbability =
      (side === "over" ? underProb : overProb) * 100;
    const checklist = checklistForLine(
      input,
      line,
      side,
      overProb,
      expectedTotal,
    );
    const passCount = checklist.filter((c) => c.status === "pass").length;
    const warnCount = checklist.filter((c) => c.status === "warn").length;
    const failCount = checklist.filter((c) => c.status === "fail").length;
    const strength = strengthFromProb(probability / 100);
    const shortlistEligible =
      strength !== "unavailable" &&
      probability >= 58 &&
      passCount >= 2 &&
      failCount <= 2;

    lines.push({
      line,
      side,
      probability: round1(probability),
      oppositeProbability: round1(oppositeProbability),
      strength,
      checklist,
      passCount,
      warnCount,
      shortlistEligible,
    });
  }

  const shortlist = lines
    .filter((row) => row.shortlistEligible)
    .sort(
      (a, b) =>
        b.probability - a.probability ||
        b.passCount - a.passCount ||
        a.line - b.line,
    );

  return { expectedTotal, lines, shortlist };
}

/** Pure helper: Poisson-free lean from expected total alone (for tests). */
export function leanFromExpectedTotal(
  expectedTotal: number,
  line: number,
): OuSide {
  return expectedTotal > line ? "over" : "under";
}
