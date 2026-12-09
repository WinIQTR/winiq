import assert from "node:assert/strict";

import {
  adjustLambdasForSignal,
  poissonOuBttsFromLambdas,
  tiltClassicProbabilities,
} from "./apply-signal-tilt";
import { blendSignalScore, type RawSignalInput } from "./blend-score";
import {
  CLASSIC_ENGINE_ID,
  CLASSIC_ENGINE_NAME,
  CLASSIC_MODEL_VERSION,
  SIGNAL_DEFAULT_WEIGHTS,
  SIGNAL_ENGINE_ID,
  SIGNAL_ENGINE_NAME,
  SIGNAL_MODEL_VERSION,
} from "./constants";
import { resolveSignalWeights } from "./normalize";

function run() {
  assert.equal(CLASSIC_ENGINE_ID, "classic");
  assert.equal(CLASSIC_ENGINE_NAME, "WinIQ Classic");
  assert.equal(CLASSIC_MODEL_VERSION, "v1.1-20-80-dc-temp");
  assert.equal(SIGNAL_ENGINE_ID, "signal");
  assert.equal(SIGNAL_ENGINE_NAME, "WinIQ Signal");
  assert.equal(SIGNAL_MODEL_VERSION, "v0.1-signal-blend-pool");

  const weightsAll = resolveSignalWeights({
    form: true,
    strength: true,
    xgShot: true,
    squadXi: true,
    injury: true,
    oddsEdge: true,
    h2h: true,
    knowledgePool: true,
    uncertainty: true,
  });
  const positiveSum =
    weightsAll.form +
    weightsAll.strength +
    weightsAll.xgShot +
    weightsAll.squadXi +
    weightsAll.injury +
    weightsAll.oddsEdge +
    weightsAll.h2h +
    weightsAll.knowledgePool;
  assert.ok(Math.abs(positiveSum - 1) < 1e-9);
  assert.equal(weightsAll.uncertainty, SIGNAL_DEFAULT_WEIGHTS.uncertainty);

  const weightsNoOdds = resolveSignalWeights({
    form: true,
    strength: true,
    xgShot: true,
    squadXi: true,
    injury: true,
    oddsEdge: false,
    h2h: true,
    knowledgePool: true,
    uncertainty: true,
  });
  assert.equal(weightsNoOdds.oddsEdge, 0);
  assert.ok(weightsNoOdds.form > SIGNAL_DEFAULT_WEIGHTS.form);

  const classic = { home: 48, draw: 26, away: 26 };
  const tiltedHome = tiltClassicProbabilities(classic, 1);
  assert.ok(tiltedHome.home > classic.home);
  assert.ok(tiltedHome.away < classic.away);
  const tiltedAway = tiltClassicProbabilities(classic, -1);
  assert.ok(tiltedAway.away > classic.away);

  const lambdas = adjustLambdasForSignal({
    classicHome: 1.4,
    classicAway: 1.1,
    edge: 0.5,
  });
  assert.ok(lambdas.home > 1.4);
  assert.ok(lambdas.away < 1.1);

  const markets = poissonOuBttsFromLambdas(1.6, 1.2);
  assert.ok(markets.over25 + markets.under25 > 99);
  assert.ok(markets.bttsYes + markets.bttsNo > 99);

  const inputs: RawSignalInput[] = [
    { key: "form", value: 0.7, available: true },
    { key: "strength", value: 0.65, available: true },
    { key: "xgShot", value: 0.6, available: true },
    { key: "squadXi", value: null, available: false, note: "missing squad" },
    { key: "injury", value: 0.55, available: true },
    { key: "oddsEdge", value: null, available: false, note: "few books" },
    { key: "h2h", value: 0.4, available: true },
    { key: "knowledgePool", value: 0.62, available: true },
    { key: "uncertainty", value: 0.2, available: true },
  ];

  const blend = blendSignalScore({
    inputs,
    leagueMatches: 80,
    homeVenueMatches: 8,
    awayVenueMatches: 8,
    minLeagueMatches: 20,
    minVenueMatches: 3,
  });
  assert.equal(blend.gates.samplePass, true);
  assert.ok(blend.score > 0.5);
  assert.ok(blend.pluggedSignals.includes("form"));
  assert.ok(!blend.pluggedSignals.includes("oddsEdge"));

  const thin = blendSignalScore({
    inputs,
    leagueMatches: 5,
    homeVenueMatches: 1,
    awayVenueMatches: 1,
    minLeagueMatches: 20,
    minVenueMatches: 3,
  });
  assert.equal(thin.gates.samplePass, false);
  assert.equal(thin.gates.publishWatch, true);

  console.log("signal-engine selftest OK");
}

run();
