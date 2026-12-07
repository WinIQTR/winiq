/**
 * Parse Neon `TeamSeasonApiStatistic.payloadJson` (API-Football /teams/statistics)
 * into fine fields already stored — no live Free API calls.
 */

export type TeamSeasonFineField = {
  key: string;
  labelEn: string;
  value: string;
};

function asNum(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function fmt(value: number | null, digits = 0): string | null {
  if (value == null) return null;
  return digits > 0 ? value.toFixed(digits) : String(Math.round(value));
}

function pair(
  a: number | null,
  b: number | null,
  sep = " / ",
): string | null {
  if (a == null && b == null) return null;
  return `${a ?? "—"}/${b ?? "—"}`.replace("/", sep);
}

function readPath(obj: unknown, path: string[]): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (!cur || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

function push(
  out: TeamSeasonFineField[],
  key: string,
  labelEn: string,
  value: string | null,
) {
  if (!value || value === "—" || value === "— / —" || value === "—/—") return;
  out.push({ key, labelEn, value });
}

/**
 * Flatten stored API-Football team season payload into display rows.
 * Only real present numbers — empty branches stay silent.
 */
export function fineFieldsFromTeamSeasonPayload(
  payload: unknown,
): TeamSeasonFineField[] {
  if (!payload || typeof payload !== "object") return [];
  const out: TeamSeasonFineField[] = [];

  const playedHome = asNum(readPath(payload, ["fixtures", "played", "home"]));
  const playedAway = asNum(readPath(payload, ["fixtures", "played", "away"]));
  push(out, "played_ha", "Played (H / A)", pair(playedHome, playedAway));

  const winsHome = asNum(readPath(payload, ["fixtures", "wins", "home"]));
  const winsAway = asNum(readPath(payload, ["fixtures", "wins", "away"]));
  push(out, "wins_ha", "Wins (H / A)", pair(winsHome, winsAway));

  const drawsHome = asNum(readPath(payload, ["fixtures", "draws", "home"]));
  const drawsAway = asNum(readPath(payload, ["fixtures", "draws", "away"]));
  push(out, "draws_ha", "Draws (H / A)", pair(drawsHome, drawsAway));

  const lossesHome = asNum(readPath(payload, ["fixtures", "loses", "home"]));
  const lossesAway = asNum(readPath(payload, ["fixtures", "loses", "away"]));
  push(out, "losses_ha", "Losses (H / A)", pair(lossesHome, lossesAway));

  const gfAvg = asNum(readPath(payload, ["goals", "for", "average", "total"]));
  const gaAvg = asNum(
    readPath(payload, ["goals", "against", "average", "total"]),
  );
  push(out, "gf_avg", "GF avg / game", fmt(gfAvg, 2));
  push(out, "ga_avg", "GA avg / game", fmt(gaAvg, 2));

  const gfHome = asNum(readPath(payload, ["goals", "for", "total", "home"]));
  const gfAway = asNum(readPath(payload, ["goals", "for", "total", "away"]));
  push(out, "gf_ha", "Goals for (H / A)", pair(gfHome, gfAway));

  const gaHome = asNum(readPath(payload, ["goals", "against", "total", "home"]));
  const gaAway = asNum(readPath(payload, ["goals", "against", "total", "away"]));
  push(out, "ga_ha", "Goals against (H / A)", pair(gaHome, gaAway));

  const csHome = asNum(readPath(payload, ["clean_sheet", "home"]));
  const csAway = asNum(readPath(payload, ["clean_sheet", "away"]));
  push(out, "cs_ha", "Clean sheets (H / A)", pair(csHome, csAway));

  const ftsHome = asNum(readPath(payload, ["failed_to_score", "home"]));
  const ftsAway = asNum(readPath(payload, ["failed_to_score", "away"]));
  push(out, "fts_ha", "Failed to score (H / A)", pair(ftsHome, ftsAway));

  const streakW = asNum(readPath(payload, ["biggest", "streak", "wins"]));
  const streakD = asNum(readPath(payload, ["biggest", "streak", "draws"]));
  const streakL = asNum(readPath(payload, ["biggest", "streak", "loses"]));
  if (streakW != null || streakD != null || streakL != null) {
    push(
      out,
      "biggest_streak",
      "Biggest streak W/D/L",
      `${streakW ?? "—"} / ${streakD ?? "—"} / ${streakL ?? "—"}`,
    );
  }

  const bigWinHome = readPath(payload, ["biggest", "wins", "home"]);
  const bigWinAway = readPath(payload, ["biggest", "wins", "away"]);
  if (typeof bigWinHome === "string" && bigWinHome.trim()) {
    push(out, "biggest_win_h", "Biggest home win", bigWinHome);
  }
  if (typeof bigWinAway === "string" && bigWinAway.trim()) {
    push(out, "biggest_win_a", "Biggest away win", bigWinAway);
  }

  const penScored = asNum(readPath(payload, ["penalty", "scored", "total"]));
  const penMissed = asNum(readPath(payload, ["penalty", "missed", "total"]));
  push(out, "penalty", "Penalties scored / missed", pair(penScored, penMissed));

  const lineups = readPath(payload, ["lineups"]);
  if (Array.isArray(lineups) && lineups.length) {
    const top = [...lineups]
      .map((row) => {
        if (!row || typeof row !== "object") return null;
        const formation = (row as { formation?: unknown }).formation;
        const played = asNum((row as { played?: unknown }).played);
        if (typeof formation !== "string" || !formation.trim() || played == null) {
          return null;
        }
        return { formation, played };
      })
      .filter((row): row is { formation: string; played: number } => Boolean(row))
      .sort((a, b) => b.played - a.played)
      .slice(0, 3);
    if (top.length) {
      push(
        out,
        "formations",
        "Formations used",
        top.map((row) => `${row.formation}×${row.played}`).join(" · "),
      );
    }
  }

  return out;
}
