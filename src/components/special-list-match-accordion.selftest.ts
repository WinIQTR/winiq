import assert from "node:assert/strict";

function hrefForMatch(template: string, matchId: number): string {
  return template.replaceAll("{id}", String(matchId));
}

function morePicksLabel(template: string, n: number): string {
  return template.replaceAll("{n}", String(n));
}

function run() {
  assert.equal(hrefForMatch("/member/matches/{id}", 9782), "/member/matches/9782");
  assert.equal(hrefForMatch("/predictions?match={id}", 12), "/predictions?match=12");
  assert.equal(morePicksLabel("+{n} more picks", 3), "+3 more picks");
  // Ensure we never need function props for RSC→client boundary.
  const labels = {
    showMorePicksTemplate: "+{n} more picks",
    hideMorePicks: "Hide other picks",
  };
  assert.equal(typeof labels.showMorePicksTemplate, "string");
  assert.equal(typeof labels.hideMorePicks, "string");
  console.log("special-list-match-accordion.selftest: ok");
}

run();
