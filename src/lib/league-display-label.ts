import { ACTIVE_COMPETITIONS } from "@/config/competitions";

/**
 * Readable league labels for audit / evaluation surfaces.
 * Prefer familiar full names or standard codes (EPL, La Liga, UCL) —
 * never CSS-truncated "L…" glyphs.
 */
const CODE_ALIASES: Record<string, string> = {
  EPL: "EPL",
  ESP: "La Liga",
  GER: "Bundesliga",
  ITA: "Serie A",
  FRA: "Ligue 1",
  TUR: "Süper Lig",
  UCL: "UCL",
  UEL: "UEL",
  UECL: "UECL",
};

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function formatLeagueDisplayLabel(
  leagueName: string | null | undefined,
  options?: { preferCode?: boolean },
): string {
  const raw = (leagueName ?? "").trim();
  if (!raw) return "—";

  const needle = normalize(raw);
  const match = ACTIVE_COMPETITIONS.find((competition) => {
    const name = normalize(competition.name);
    const shortName = normalize(competition.shortName);
    return (
      needle === name ||
      needle === shortName ||
      needle.includes(name) ||
      name.includes(needle)
    );
  });

  if (!match) return raw;

  if (options?.preferCode) {
    return CODE_ALIASES[match.shortName] ?? match.shortName;
  }

  // Cups: standard codes read cleaner than full UEFA titles in dense tables.
  if (match.kind === "EUROPEAN_CUP") {
    return match.shortName;
  }

  // Domestic: familiar short brands (EPL / La Liga), not country codes.
  return CODE_ALIASES[match.shortName] ?? match.name;
}
