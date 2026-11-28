export type FormResult = "W" | "D" | "L";

/** Goal difference from the team's perspective (homeScore − awayScore for home). */
export type TeamFormMaps = {
  overall: Map<number, FormResult[]>;
  home: Map<number, FormResult[]>;
  away: Map<number, FormResult[]>;
  /** Signed GD per match, oldest → newest, trimmed with form strips. */
  overallGd: Map<number, number[]>;
  homeGd: Map<number, number[]>;
  awayGd: Map<number, number[]>;
};
