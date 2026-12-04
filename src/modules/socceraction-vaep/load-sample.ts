import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { StatsBombMatchSample } from "./types";

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));

export function samplePossessionPath(): string {
  return join(MODULE_DIR, "fixtures", "sample-possession.json");
}

export function loadBundledStatsBombSample(): StatsBombMatchSample {
  const raw = readFileSync(samplePossessionPath(), "utf8");
  const parsed = JSON.parse(raw) as StatsBombMatchSample;
  if (!parsed?.sampleId || !Array.isArray(parsed.events)) {
    throw new Error("Invalid socceraction-vaep offline sample JSON");
  }
  if (parsed.source !== "statsbomb_open_data_shaped") {
    throw new Error("Offline sample source must be statsbomb_open_data_shaped");
  }
  return parsed;
}

/** Parse + light-validate an already-loaded JSON object (browser-safe). */
export function parseStatsBombSample(
  value: unknown,
): StatsBombMatchSample | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<StatsBombMatchSample>;
  if (
    typeof row.sampleId !== "string" ||
    row.source !== "statsbomb_open_data_shaped" ||
    typeof row.label !== "string" ||
    !Array.isArray(row.events) ||
    typeof row.pitchLength !== "number" ||
    typeof row.pitchWidth !== "number"
  ) {
    return null;
  }
  return row as StatsBombMatchSample;
}
