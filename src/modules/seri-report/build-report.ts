import type {
  SeriDirectionStrength,
  SeriEdgeStatus,
  SeriFormRow,
  SeriMatchReport,
  SeriReportInput,
  SeriReportLine,
} from "./types";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function outcomeLabel(selection: string | null | undefined): string {
  const raw = (selection ?? "").trim().toUpperCase();
  if (raw === "1" || raw === "HOME" || raw === "H") return "1 (ev)";
  if (raw === "X" || raw === "DRAW" || raw === "D") return "X (beraberlik)";
  if (raw === "2" || raw === "AWAY" || raw === "A") return "2 (dep)";
  return selection?.trim() || "—";
}

export function classifyDirectionStrength(
  home: number,
  draw: number,
  away: number,
): SeriDirectionStrength {
  const probs = [clampPct(home), clampPct(draw), clampPct(away)].sort(
    (a, b) => b - a,
  );
  const top = probs[0] ?? 0;
  const second = probs[1] ?? 0;
  const lead = top - second;
  if (top <= 0) return "unavailable";
  // football-prediction-skill style thresholds (pp on 0–100 scale).
  if (top >= 50 && lead >= 18) return "strong";
  if (top >= 40 && lead >= 8) return "moderate";
  return "slight";
}

export function classifyEdgeStatus(input: {
  hasPublishedPrediction: boolean;
  direction: SeriDirectionStrength;
  fairOdds: number | null;
  modelProbability: number;
  ratingEdge: string | null | undefined;
  confidenceScore: number;
}): SeriEdgeStatus {
  if (!input.hasPublishedPrediction || input.direction === "unavailable") {
    return "unavailable";
  }

  const implied =
    input.modelProbability > 0 ? 100 / input.modelProbability : null;
  const fair = input.fairOdds != null && input.fairOdds > 1 ? input.fairOdds : null;

  if (fair != null && implied != null) {
    const premiumPct = ((fair - implied) / implied) * 100;
    // Fair odds above model-implied ≈ market soft / model lean — watch/candidate.
    // Without independent book SP we cannot claim verified value → unverified/watch.
    if (premiumPct >= 8 && input.confidenceScore >= 60) return "watch";
    if (premiumPct >= 3) return "unverified";
  }

  const edge = (input.ratingEdge ?? "").toUpperCase();
  if (edge === "EVEN" || edge === "") {
    return input.direction === "slight" ? "no_edge" : "unverified";
  }
  if (input.confidenceScore >= 70 && input.direction === "strong") {
    return "unverified";
  }
  return input.direction === "slight" ? "no_edge" : "unverified";
}

function directionTr(strength: SeriDirectionStrength): string {
  switch (strength) {
    case "strong":
      return "belirgin yön";
    case "moderate":
      return "orta yön";
    case "slight":
      return "hafif yön";
    default:
      return "yön yok";
  }
}

function edgeTr(status: SeriEdgeStatus): string {
  switch (status) {
    case "candidate":
      return "fiyat adayı (bağımsız doğrulanmadı)";
    case "watch":
      return "izlenebilir fark (bağımsız SP yok)";
    case "no_edge":
      return "net fiyat avantajı yok";
    case "unverified":
      return "değer bağımsız doğrulanmadı";
    default:
      return "değer ölçülemedi";
  }
}

/**
 * Build 3–6 short TR report lines: başlık / model / edge / risk (+ optional note).
 */
export function buildSeriMatchReport(input: SeriReportInput): SeriMatchReport {
  const lines: SeriReportLine[] = [];
  const homeP = clampPct(input.homeProbability);
  const drawP = clampPct(input.drawProbability);
  const awayP = clampPct(input.awayProbability);
  const direction = classifyDirectionStrength(homeP, drawP, awayP);

  const pickProb = clampPct(
    input.primaryProbability ?? input.predictedProbability,
  );
  const conf = clampPct(input.confidenceScore);
  const fairOdds =
    input.primaryFairOdds != null && input.primaryFairOdds > 1
      ? input.primaryFairOdds
      : pickProb > 0
        ? round1(100 / pickProb)
        : null;

  const edgeStatus = classifyEdgeStatus({
    hasPublishedPrediction: input.hasPublishedPrediction,
    direction,
    fairOdds,
    modelProbability: pickProb,
    ratingEdge: input.ratingEdge,
    confidenceScore: conf,
  });

  const market = (input.primaryMarket ?? "Maç sonucu").trim();
  const selection = outcomeLabel(input.primarySelection);
  const headline = `${input.homeTeam} – ${input.awayTeam}: ${market} • ${selection}`;

  // 1) Başlık / highlight
  lines.push({
    kind: "title",
    text: headline,
  });

  // 2) Model
  let modelText: string;
  if (!input.hasPublishedPrediction || (homeP <= 0 && drawP <= 0 && awayP <= 0)) {
    modelText = "Yayımlanmış model tahmini yok; olasılık üretilmedi.";
  } else {
    const xgHome =
      input.expectedHomeGoals != null && Number.isFinite(input.expectedHomeGoals)
        ? round1(input.expectedHomeGoals)
        : null;
    const xgAway =
      input.expectedAwayGoals != null && Number.isFinite(input.expectedAwayGoals)
        ? round1(input.expectedAwayGoals)
        : null;
    const xgBit =
      xgHome != null && xgAway != null
        ? ` Beklenen gol ≈ ${xgHome}–${xgAway}.`
        : "";
    modelText = `Model 1/X/2: %${homeP.toFixed(0)} / %${drawP.toFixed(0)} / %${awayP.toFixed(0)}; seçim %${pickProb.toFixed(0)}, güven %${conf.toFixed(0)} (${directionTr(direction)}).${xgBit}`;
  }
  lines.push({ kind: "model", text: modelText });

  // 3) Edge
  const rating = (input.ratingEdge ?? "").toUpperCase();
  const ratingBit =
    rating === "HOME"
      ? "Rating ev lehine."
      : rating === "AWAY"
        ? "Rating dep lehine."
        : rating === "EVEN"
          ? "Rating dengeli."
          : "";
  const fairBit =
    fairOdds != null ? ` Model adil oran ≈ ${fairOdds.toFixed(2)}.` : "";
  const edgeText = `${edgeTr(edgeStatus)}.${fairBit}${ratingBit ? ` ${ratingBit}` : ""}`;
  lines.push({
    kind: "edge",
    text: `Edge: ${edgeText}`,
  });

  // 4) Risk
  const risks: string[] = [];
  if (!input.hasPublishedPrediction) {
    risks.push("yayımlanmış snapshot yok");
  }
  if (direction === "slight" || direction === "unavailable") {
    risks.push("sonuçlar yakın / belirsiz");
  }
  if (conf > 0 && conf < 55) {
    risks.push(`düşük güven (%${conf.toFixed(0)})`);
  }
  if (rating === "EVEN") {
    risks.push("rating dengesi");
  }
  if (
    input.primaryReliability != null &&
    Number.isFinite(input.primaryReliability) &&
    input.primaryReliability < 55
  ) {
    risks.push(`seçim güvenilirliği düşük (%${input.primaryReliability.toFixed(0)})`);
  }
  for (const warning of input.warnings ?? []) {
    if (/fallback|unavailable|not available|yok/i.test(warning)) {
      risks.push("veri uyarısı");
      break;
    }
  }
  if (!risks.length) {
    risks.push("standart maç riski; garanti yok");
  }
  const riskText = risks.slice(0, 3).join("; ") + ".";
  lines.push({
    kind: "risk",
    text: `Risk: ${riskText}`,
  });

  // 5–6) Optional Seri Notlar / form rows (real streak lines only)
  const formRows: SeriFormRow[] = (input.formRows ?? [])
    .map((row) => ({
      teamLabel: row.teamLabel.trim(),
      teamRole: row.teamRole,
      text: row.text.trim(),
    }))
    .filter((row) => row.text.length >= 8)
    .slice(0, 2);

  if (!formRows.length) {
    for (const note of (input.streakSummaries ?? [])
      .map((line) => line.trim())
      .filter((line) => line.length >= 8)
      .slice(0, 2)) {
      formRows.push({
        teamLabel: "",
        teamRole: "h2h",
        text: note,
      });
    }
  }

  for (const row of formRows) {
    lines.push({ kind: "note", text: row.text });
  }

  return {
    direction,
    edgeStatus,
    headline,
    modelText,
    edgeText,
    riskText,
    formRows,
    lines: lines.slice(0, 6),
    confidenceScore: conf,
    hasPublishedPrediction: input.hasPublishedPrediction,
  };
}
