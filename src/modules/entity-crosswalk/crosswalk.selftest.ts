import assert from "node:assert/strict";

import {
  buildEntityCrosswalk,
  normalizeEntityName,
  namesEqual,
} from "./index";

function run() {
  assert.equal(normalizeEntityName("FC Bayern München"), "bayern munchen");
  assert.ok(namesEqual("Man Utd", "Manchester United") === false);
  // soft match is via registry search, not namesEqual

  const registry = buildEntityCrosswalk([
    {
      id: "winiq_team_galatasaray",
      kind: "team",
      name: "Galatasaray",
      aliases: ["extra-gs-alias"],
      externalIds: { fotmob: "8636" },
    },
  ]);

  assert.ok(registry.size >= 20);

  const byApi = registry.resolve({
    provider: "api_football",
    id: "645",
    kind: "team",
  });
  assert.ok("entity" in byApi);
  assert.equal(byApi.entity.name, "Galatasaray");
  assert.equal(byApi.entity.externalIds.fotmob, "8636");
  assert.ok(byApi.entity.aliases?.includes("extra-gs-alias"));

  const tmToApi = registry.translate("transfermarkt", "141", "api_football", "team");
  assert.equal(tmToApi, "645");

  const batch = registry.resolveBatch([
    { provider: "api_football", id: "39", kind: "competition" },
    { provider: "api_football", id: "999999", kind: "team" },
  ]);
  assert.ok("entity" in batch[0]);
  assert.equal(batch[0].entity.name, "Premier League");
  assert.ok("error" in batch[1]);
  assert.equal(batch[1].error, "not_found");

  const manU = registry.matchTeamName("Man Utd");
  assert.ok(manU);
  assert.equal(registry.apiFootballId(manU!), 33);

  const soft = registry.searchByName("Spurs", { kind: "team", limit: 1 });
  assert.equal(soft[0]?.entity.externalIds.api_football, "47");

  const superLig = registry.matchCompetitionName("Turkish Super Lig");
  assert.equal(superLig?.externalIds.api_football, "203");

  const unknownProvider = registry.resolve({
    provider: "api_football",
    id: "",
  });
  assert.ok("error" in unknownProvider);
  assert.equal(unknownProvider.error, "missing_fields");

  console.log("entity-crosswalk selftest OK", {
    version: registry.version,
    size: registry.size,
  });
}

run();
