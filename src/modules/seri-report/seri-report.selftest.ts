import assert from "node:assert/strict";

import {
  buildSeriMatchReport,
  classifyDirectionStrength,
  classifyEdgeStatus,
} from "./build-report";

function run() {
  assert.equal(classifyDirectionStrength(55, 25, 20), "strong");
  assert.equal(classifyDirectionStrength(44, 30, 26), "moderate");
  assert.equal(classifyDirectionStrength(36, 33, 31), "slight");
  assert.equal(classifyDirectionStrength(0, 0, 0), "unavailable");

  assert.equal(
    classifyEdgeStatus({
      hasPublishedPrediction: false,
      direction: "strong",
      fairOdds: 1.8,
      modelProbability: 55,
      ratingEdge: "HOME",
      confidenceScore: 80,
    }),
    "unavailable",
  );

  const report = buildSeriMatchReport({
    homeTeam: "Galatasaray",
    awayTeam: "Fenerbahçe",
    hasPublishedPrediction: true,
    homeProbability: 48,
    drawProbability: 28,
    awayProbability: 24,
    predictedProbability: 48,
    confidenceScore: 72,
    ratingEdge: "HOME",
    expectedHomeGoals: 1.6,
    expectedAwayGoals: 1.1,
    primaryMarket: "Match result",
    primarySelection: "1",
    primaryProbability: 48,
    primaryFairOdds: 2.05,
    primaryReliability: 70,
    streakSummaries: [
      "Galatasaray son 5 ev maçının 4'ünü kazandı.",
    ],
  });

  assert.ok(report.lines.length >= 4 && report.lines.length <= 6);
  assert.equal(report.lines[0]!.kind, "title");
  assert.equal(report.lines[1]!.kind, "model");
  assert.equal(report.lines[2]!.kind, "edge");
  assert.equal(report.lines[3]!.kind, "risk");
  assert.match(report.headline, /Galatasaray/);
  assert.match(report.headline, /•/);
  assert.match(report.modelText, /Model 1\/X\/2/);
  assert.match(report.edgeText, /değer|fiyat|izlenebilir/i);
  assert.match(report.riskText, /risk|garanti|güven/i);
  assert.equal(report.formRows.length, 1);
  assert.match(report.formRows[0]!.text, /Galatasaray/);
  assert.match(report.lines[0]!.text, /Galatasaray/);
  assert.match(report.lines[1]!.text, /Model 1\/X\/2/);
  assert.match(report.lines[2]!.text, /Edge:/);
  assert.match(report.lines[3]!.text, /Risk:/);
  assert.ok(report.lines.some((line) => line.kind === "note"));

  const unpublished = buildSeriMatchReport({
    homeTeam: "A",
    awayTeam: "B",
    hasPublishedPrediction: false,
    homeProbability: 0,
    drawProbability: 0,
    awayProbability: 0,
    predictedProbability: 0,
    confidenceScore: 0,
  });
  assert.equal(unpublished.direction, "unavailable");
  assert.equal(unpublished.edgeStatus, "unavailable");
  assert.match(unpublished.lines[1]!.text, /Yayımlanmış model/);

  console.log("seri-report selftest OK", {
    lines: report.lines.length,
    direction: report.direction,
    edge: report.edgeStatus,
  });
}

run();
