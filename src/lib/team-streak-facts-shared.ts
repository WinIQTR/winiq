/**
 * Pure team streak / recent-match facts for match cards.
 * No Prisma, no API — feed finished match samples only (oldest → newest).
 *
 * Feature version: team-streak-facts@v1 (display + optional offline soft prior).
 * Production locked model must NOT import softPrior into live scoring.
 */

export type FormResult = "W" | "D" | "L";

export type TeamMatchSample = {
  /** ISO kickoff (team's finished match). */
  kickoffAt: string;
  gf: number;
  ga: number;
  result: FormResult;
  venue: "home" | "away";
  opponentId: number;
  /** Half-time goals for/against when imported; null/undefined = HT unknown. */
  htGf?: number | null;
  htGa?: number | null;
};

export type StreakFactKind =
  | "win_streak"
  | "unbeaten_streak"
  | "loss_streak"
  | "scoring_streak"
  | "clean_sheet_streak"
  | "window_wins"
  | "window_unbeaten"
  | "under_25"
  | "over_25"
  | "btts"
  | "h2h_wins"
  | "failed_to_score_streak"
  | "win_to_nil_streak"
  | "draw_streak"
  | "margin_win_streak"
  | "heavy_loss_streak"
  | "goals_for_window"
  | "goals_against_window"
  | "ht_win_streak"
  | "ht_unbeaten"
  | "ht_ft_comeback_rate"
  | "ht_ft_blow_lead_rate"
  | "first_half_over_05"
  | "first_half_under_05"
  | "home_btts"
  | "away_over_25";

export type StreakFact = {
  kind: StreakFactKind;
  /**
   * English dictionary source with placeholders ({team}, {n}, …).
   * UI runs translate(sourceEn) then replaces vars.
   */
  sourceEn: string;
  vars: Record<string, string>;
  /** Sample size honestly stated in the sentence. */
  sampleSize: number;
  /** Higher = more noteworthy for the card (capped selection). */
  score: number;
  teamRole: "home" | "away" | "h2h";
};

export function formatStreakFact(
  fact: StreakFact,
  t: (source: string) => string = (s) => s,
): string {
  let text = t(fact.sourceEn);
  for (const [key, value] of Object.entries(fact.vars)) {
    text = text.replaceAll(`{${key}}`, value);
  }
  return text;
}

export type TeamStreakFactsResult = {
  facts: StreakFact[];
  /** ISO of newest finished sample used (either side). */
  updatedAt: string | null;
  /** True when neither side had enough finished matches. */
  insufficient: boolean;
};

export const TEAM_STREAK_FACTS_VERSION = "team-streak-facts@v2";

const MIN_WINDOW = 3;
const PREFERRED_WINDOW = 5;
const PREFERRED_WINDOW_10 = 10;
const MARGIN_GD = 2;

function resultOf(gf: number, ga: number): FormResult {
  if (gf > ga) return "W";
  if (gf < ga) return "L";
  return "D";
}

export function samplesFromScores(
  rows: Array<{
    kickoffAt: Date | string;
    gf: number;
    ga: number;
    venue: "home" | "away";
    opponentId: number;
    htGf?: number | null;
    htGa?: number | null;
  }>,
): TeamMatchSample[] {
  return rows.map((row) => ({
    kickoffAt:
      typeof row.kickoffAt === "string"
        ? row.kickoffAt
        : row.kickoffAt.toISOString(),
    gf: row.gf,
    ga: row.ga,
    result: resultOf(row.gf, row.ga),
    venue: row.venue,
    opponentId: row.opponentId,
    htGf: row.htGf ?? null,
    htGa: row.htGa ?? null,
  }));
}

function hasHt(m: TeamMatchSample): m is TeamMatchSample & {
  htGf: number;
  htGa: number;
} {
  return typeof m.htGf === "number" && typeof m.htGa === "number";
}

type HtSample = TeamMatchSample & { htGf: number; htGa: number };

function htSamples(samples: readonly TeamMatchSample[]): HtSample[] {
  return samples.filter(hasHt);
}

function takeLast<T>(list: readonly T[], n: number): T[] {
  if (n <= 0 || list.length === 0) return [];
  return list.slice(Math.max(0, list.length - n));
}

function streakWhile<T>(
  samples: readonly T[],
  pred: (m: T) => boolean,
): number {
  let count = 0;
  for (let i = samples.length - 1; i >= 0; i -= 1) {
    if (!pred(samples[i]!)) break;
    count += 1;
  }
  return count;
}

function windowOf<T>(samples: readonly T[], preferred: number): T[] {
  if (samples.length < MIN_WINDOW) return [];
  const n = Math.min(preferred, samples.length);
  return takeLast(samples, n);
}

function venueFilter(
  samples: readonly TeamMatchSample[],
  venue: "home" | "away",
): TeamMatchSample[] {
  return samples.filter((m) => m.venue === venue);
}

function counts(samples: readonly TeamMatchSample[]) {
  return {
    n: samples.length,
    wins: samples.filter((m) => m.result === "W").length,
    draws: samples.filter((m) => m.result === "D").length,
    losses: samples.filter((m) => m.result === "L").length,
    under25: samples.filter((m) => m.gf + m.ga < 2.5).length,
    over25: samples.filter((m) => m.gf + m.ga > 2.5).length,
    btts: samples.filter((m) => m.gf > 0 && m.ga > 0).length,
    avgGoals:
      samples.length === 0
        ? 0
        : samples.reduce((sum, m) => sum + m.gf + m.ga, 0) / samples.length,
  };
}

function pushFact(list: StreakFact[], fact: StreakFact | null) {
  if (fact) list.push(fact);
}

function winStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.result === "W");
  if (n < 2) return null;
  const sourceEn =
    venueLabel === "home"
      ? "{team} won their last {n} home matches."
      : venueLabel === "away"
        ? "{team} won their last {n} away matches."
        : "{team} won their last {n} matches.";
  return {
    kind: "win_streak",
    sourceEn,
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 40 + n * 12 + (venueLabel !== "overall" ? 8 : 0),
    teamRole: role,
  };
}

function unbeatenStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.result !== "L");
  if (n < 3) return null;
  // Prefer dedicated win streak when it's a pure win run of same length.
  const wins = streakWhile(samples, (m) => m.result === "W");
  if (wins === n) return null;
  const sourceEn =
    venueLabel === "home"
      ? "{team} are unbeaten in their last {n} home matches."
      : venueLabel === "away"
        ? "{team} are unbeaten in their last {n} away matches."
        : "{team} are unbeaten in their last {n} matches.";
  return {
    kind: "unbeaten_streak",
    sourceEn,
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 32 + n * 10 + (venueLabel !== "overall" ? 6 : 0),
    teamRole: role,
  };
}

function lossStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.result === "L");
  if (n < 3) return null;
  const sourceEn =
    venueLabel === "home"
      ? "{team} lost their last {n} home matches."
      : venueLabel === "away"
        ? "{team} lost their last {n} away matches."
        : "{team} lost their last {n} matches.";
  return {
    kind: "loss_streak",
    sourceEn,
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 28 + n * 9,
    teamRole: role,
  };
}

function scoringStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.gf > 0);
  if (n < 4) return null;
  return {
    kind: "scoring_streak",
    sourceEn: "{team} have scored in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 24 + n * 7,
    teamRole: role,
  };
}

function cleanSheetStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.ga === 0);
  if (n < 3) return null;
  const sourceEn =
    venueLabel === "home"
      ? "{team} kept a clean sheet in their last {n} home matches."
      : venueLabel === "away"
        ? "{team} kept a clean sheet in their last {n} away matches."
        : "{team} kept a clean sheet in their last {n} matches.";
  return {
    kind: "clean_sheet_streak",
    sourceEn,
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 30 + n * 10 + (venueLabel !== "overall" ? 5 : 0),
    teamRole: role,
  };
}

function windowWinsFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
  preferred = PREFERRED_WINDOW,
): StreakFact | null {
  const window = windowOf(samples, preferred);
  if (!window.length) return null;
  const c = counts(window);
  if (c.wins < Math.ceil(c.n * 0.6) || c.wins < 3) return null;
  const sourceEn =
    venueLabel === "home"
      ? "{team} won {wins} of their last {n} home matches."
      : venueLabel === "away"
        ? "{team} won {wins} of their last {n} away matches."
        : "{team} won {wins} of their last {n} matches.";
  return {
    kind: "window_wins",
    sourceEn,
    vars: { team, wins: String(c.wins), n: String(c.n) },
    sampleSize: c.n,
    score: 18 + c.wins * 6 + (venueLabel !== "overall" ? 4 : 0),
    teamRole: role,
  };
}

function windowUnbeatenFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
): StreakFact | null {
  const window = windowOf(samples, PREFERRED_WINDOW);
  if (!window.length) return null;
  const c = counts(window);
  if (c.losses > 0 || c.wins < 2 || c.n < 4) return null;
  const sourceEn =
    venueLabel === "home"
      ? "{team} are unbeaten in their last {n} home matches."
      : venueLabel === "away"
        ? "{team} are unbeaten in their last {n} away matches."
        : "{team} are unbeaten in their last {n} matches.";
  return {
    kind: "window_unbeaten",
    sourceEn,
    vars: { team, n: String(c.n) },
    sampleSize: c.n,
    score: 22 + c.n * 5 + (venueLabel !== "overall" ? 4 : 0),
    teamRole: role,
  };
}

function goalsLineFact(
  team: string,
  samples: readonly TeamMatchSample[],
  venueLabel: "home" | "away" | "overall",
  role: "home" | "away",
  mode: "under_25" | "over_25" | "btts_yes" | "btts_no" | "clean_window",
): StreakFact | null {
  const window = windowOf(samples, PREFERRED_WINDOW);
  if (!window.length) return null;
  const c = counts(window);

  if (mode === "under_25" && c.under25 >= Math.ceil(c.n * 0.7) && c.under25 >= 3) {
    const sourceEn =
      venueLabel === "home"
        ? "{k} of {team}'s last {n} home matches finished under 2.5 goals."
        : venueLabel === "away"
          ? "{k} of {team}'s last {n} away matches finished under 2.5 goals."
          : "{k} of {team}'s last {n} matches finished under 2.5 goals.";
    return {
      kind: "under_25",
      sourceEn,
      vars: { team, k: String(c.under25), n: String(c.n) },
      sampleSize: c.n,
      score: 16 + c.under25 * 5,
      teamRole: role,
    };
  }
  if (mode === "over_25" && c.over25 >= Math.ceil(c.n * 0.7) && c.over25 >= 3) {
    const sourceEn =
      venueLabel === "home"
        ? "{k} of {team}'s last {n} home matches finished over 2.5 goals."
        : venueLabel === "away"
          ? "{k} of {team}'s last {n} away matches finished over 2.5 goals."
          : "{k} of {team}'s last {n} matches finished over 2.5 goals.";
    return {
      kind: "over_25",
      sourceEn,
      vars: { team, k: String(c.over25), n: String(c.n) },
      sampleSize: c.n,
      score: 16 + c.over25 * 5,
      teamRole: role,
    };
  }
  if (mode === "btts_yes" && c.btts >= Math.ceil(c.n * 0.7) && c.btts >= 3) {
    const sourceEn =
      venueLabel === "home"
        ? "Both teams scored in {k} of {team}'s last {n} home matches."
        : venueLabel === "away"
          ? "Both teams scored in {k} of {team}'s last {n} away matches."
          : "Both teams scored in {k} of {team}'s last {n} matches.";
    return {
      kind: "btts",
      sourceEn,
      vars: { team, k: String(c.btts), n: String(c.n) },
      sampleSize: c.n,
      score: 14 + c.btts * 4,
      teamRole: role,
    };
  }
  if (mode === "clean_window") {
    const clean = window.filter((m) => m.ga === 0).length;
    if (clean >= 3 && clean >= Math.ceil(c.n * 0.6)) {
      const conceded = c.n - clean;
      const sourceEn =
        venueLabel === "home"
          ? "{team} conceded in only {k} of their last {n} home matches."
          : venueLabel === "away"
            ? "{team} conceded in only {k} of their last {n} away matches."
            : "{team} conceded in only {k} of their last {n} matches.";
      return {
        kind: "clean_sheet_streak",
        sourceEn,
        vars: { team, k: String(conceded), n: String(c.n) },
        sampleSize: c.n,
        score: 17 + clean * 5,
        teamRole: role,
      };
    }
  }
  return null;
}

function h2hFact(
  homeTeam: string,
  awayTeam: string,
  homeSamples: readonly TeamMatchSample[],
  awayTeamId: number,
): StreakFact | null {
  const meetings = homeSamples.filter((m) => m.opponentId === awayTeamId);
  const window = takeLast(meetings, PREFERRED_WINDOW);
  if (window.length < MIN_WINDOW) return null;
  const wins = window.filter((m) => m.result === "W").length;
  if (wins < 2) return null;
  return {
    kind: "h2h_wins",
    sourceEn:
      "{home} won {wins} of the last {n} meetings with {away}.",
    vars: {
      home: homeTeam,
      away: awayTeam,
      wins: String(wins),
      n: String(window.length),
    },
    sampleSize: window.length,
    score: 12 + wins * 4, // secondary — small sample
    teamRole: "h2h",
  };
}

function failedToScoreStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.gf === 0);
  if (n < 3) return null;
  return {
    kind: "failed_to_score_streak",
    sourceEn: "{team} failed to score in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 26 + n * 9,
    teamRole: role,
  };
}

function winToNilStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.result === "W" && m.ga === 0);
  if (n < 2) return null;
  return {
    kind: "win_to_nil_streak",
    sourceEn: "{team} won to nil in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 34 + n * 11,
    teamRole: role,
  };
}

function drawStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(samples, (m) => m.result === "D");
  if (n < 3) return null;
  return {
    kind: "draw_streak",
    sourceEn: "{team} drew their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 22 + n * 8,
    teamRole: role,
  };
}

function marginWinStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(
    samples,
    (m) => m.result === "W" && m.gf - m.ga >= MARGIN_GD,
  );
  if (n < 2) return null;
  return {
    kind: "margin_win_streak",
    sourceEn:
      "{team} won by 2+ goals in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 30 + n * 10,
    teamRole: role,
  };
}

function heavyLossStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const n = streakWhile(
    samples,
    (m) => m.result === "L" && m.ga - m.gf >= MARGIN_GD,
  );
  if (n < 2) return null;
  return {
    kind: "heavy_loss_streak",
    sourceEn:
      "{team} lost by 2+ goals in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 24 + n * 9,
    teamRole: role,
  };
}

function goalsWindowFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
  mode: "for" | "against",
): StreakFact | null {
  const window = windowOf(samples, PREFERRED_WINDOW);
  if (!window.length) return null;
  const total =
    mode === "for"
      ? window.reduce((sum, m) => sum + m.gf, 0)
      : window.reduce((sum, m) => sum + m.ga, 0);
  const avg = total / window.length;
  if (mode === "for" && avg < 1.6) return null;
  if (mode === "against" && avg < 1.6) return null;
  return {
    kind: mode === "for" ? "goals_for_window" : "goals_against_window",
    sourceEn:
      mode === "for"
        ? "{team} averaged {avg} goals scored over their last {n} matches."
        : "{team} averaged {avg} goals conceded over their last {n} matches.",
    vars: { team, avg: avg.toFixed(1), n: String(window.length) },
    sampleSize: window.length,
    score: 12 + Math.round(avg * 4),
    teamRole: role,
  };
}

function htWinStreakFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const ht = htSamples(samples);
  if (ht.length < MIN_WINDOW) return null;
  const n = streakWhile(ht, (m) => m.htGf > m.htGa);
  if (n < 2) return null;
  return {
    kind: "ht_win_streak",
    sourceEn: "{team} led at half-time in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 28 + n * 9,
    teamRole: role,
  };
}

function htUnbeatenFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const ht = htSamples(samples);
  if (ht.length < MIN_WINDOW) return null;
  const n = streakWhile(ht, (m) => m.htGf >= m.htGa);
  if (n < 3) return null;
  const wins = streakWhile(ht, (m) => m.htGf > m.htGa);
  if (wins === n) return null;
  return {
    kind: "ht_unbeaten",
    sourceEn:
      "{team} were unbeaten at half-time in their last {n} matches.",
    vars: { team, n: String(n) },
    sampleSize: n,
    score: 24 + n * 7,
    teamRole: role,
  };
}

function htFtRateFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
  mode: "comeback" | "blow_lead",
): StreakFact | null {
  const ht = htSamples(samples);
  const window = windowOf(ht, PREFERRED_WINDOW_10);
  if (window.length < MIN_WINDOW) return null;

  if (mode === "comeback") {
    const behind = window.filter((m) => m.htGf < m.htGa);
    if (behind.length < 2) return null;
    const rescued = behind.filter((m) => m.result !== "L").length;
    const rate = rescued / behind.length;
    if (rate < 0.5 || rescued < 2) return null;
    return {
      kind: "ht_ft_comeback_rate",
      sourceEn:
        "{team} avoided defeat after trailing at HT in {k} of {n} such matches (last {w}).",
      vars: {
        team,
        k: String(rescued),
        n: String(behind.length),
        w: String(window.length),
      },
      sampleSize: behind.length,
      score: 18 + rescued * 5,
      teamRole: role,
    };
  }

  const ahead = window.filter((m) => m.htGf > m.htGa);
  if (ahead.length < 2) return null;
  const blown = ahead.filter((m) => m.result !== "W").length;
  const rate = blown / ahead.length;
  if (rate < 0.4 || blown < 2) return null;
  return {
    kind: "ht_ft_blow_lead_rate",
    sourceEn:
      "{team} dropped points after leading at HT in {k} of {n} such matches (last {w}).",
    vars: {
      team,
      k: String(blown),
      n: String(ahead.length),
      w: String(window.length),
    },
    sampleSize: ahead.length,
    score: 16 + blown * 5,
    teamRole: role,
  };
}

function firstHalfGoalsLineFact(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
  mode: "over_05" | "under_05",
): StreakFact | null {
  const ht = htSamples(samples);
  const window = windowOf(ht, PREFERRED_WINDOW);
  if (!window.length) return null;
  const hits =
    mode === "over_05"
      ? window.filter((m) => m.htGf + m.htGa > 0.5).length
      : window.filter((m) => m.htGf + m.htGa < 0.5).length;
  if (hits < 3 || hits < Math.ceil(window.length * 0.7)) return null;
  return {
    kind: mode === "over_05" ? "first_half_over_05" : "first_half_under_05",
    sourceEn:
      mode === "over_05"
        ? "{k} of {team}'s last {n} matches had a first-half goal."
        : "{k} of {team}'s last {n} matches had a goalless first half.",
    vars: { team, k: String(hits), n: String(window.length) },
    sampleSize: window.length,
    score: 14 + hits * 4,
    teamRole: role,
  };
}

function homeBttsFact(
  team: string,
  homeSamples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const window = windowOf(homeSamples, PREFERRED_WINDOW);
  if (!window.length) return null;
  const c = counts(window);
  if (c.btts < 3 || c.btts < Math.ceil(c.n * 0.7)) return null;
  return {
    kind: "home_btts",
    sourceEn:
      "Both teams scored in {k} of {team}'s last {n} home matches.",
    vars: { team, k: String(c.btts), n: String(c.n) },
    sampleSize: c.n,
    score: 15 + c.btts * 4,
    teamRole: role,
  };
}

function awayOver25Fact(
  team: string,
  awaySamples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact | null {
  const window = windowOf(awaySamples, PREFERRED_WINDOW);
  if (!window.length) return null;
  const c = counts(window);
  if (c.over25 < 3 || c.over25 < Math.ceil(c.n * 0.7)) return null;
  return {
    kind: "away_over_25",
    sourceEn:
      "{k} of {team}'s last {n} away matches finished over 2.5 goals.",
    vars: { team, k: String(c.over25), n: String(c.n) },
    sampleSize: c.n,
    score: 15 + c.over25 * 4,
    teamRole: role,
  };
}

function factsForTeam(
  team: string,
  samples: readonly TeamMatchSample[],
  role: "home" | "away",
): StreakFact[] {
  const out: StreakFact[] = [];
  const home = venueFilter(samples, "home");
  const away = venueFilter(samples, "away");
  const venuePreferred = role === "home" ? home : away;
  const venueLabel = role === "home" ? "home" : "away";

  pushFact(out, winStreakFact(team, venuePreferred, venueLabel, role));
  pushFact(out, winStreakFact(team, samples, "overall", role));
  pushFact(out, unbeatenStreakFact(team, venuePreferred, venueLabel, role));
  pushFact(out, unbeatenStreakFact(team, samples, "overall", role));
  pushFact(out, lossStreakFact(team, venuePreferred, venueLabel, role));
  pushFact(out, lossStreakFact(team, samples, "overall", role));
  pushFact(out, scoringStreakFact(team, samples, role));
  pushFact(out, cleanSheetStreakFact(team, venuePreferred, venueLabel, role));
  pushFact(out, cleanSheetStreakFact(team, samples, "overall", role));
  pushFact(out, windowWinsFact(team, venuePreferred, venueLabel, role));
  pushFact(out, windowWinsFact(team, samples, "overall", role));
  pushFact(out, windowWinsFact(team, samples, "overall", role, PREFERRED_WINDOW_10));
  pushFact(out, windowUnbeatenFact(team, venuePreferred, venueLabel, role));
  pushFact(out, goalsLineFact(team, venuePreferred, venueLabel, role, "under_25"));
  pushFact(out, goalsLineFact(team, venuePreferred, venueLabel, role, "over_25"));
  pushFact(out, goalsLineFact(team, samples, "overall", role, "btts_yes"));
  pushFact(out, goalsLineFact(team, venuePreferred, venueLabel, role, "clean_window"));

  // §4.1 v2 kinds — FT/HT already on Match; display-only (model LOCKED).
  pushFact(out, failedToScoreStreakFact(team, samples, role));
  pushFact(out, winToNilStreakFact(team, samples, role));
  pushFact(out, drawStreakFact(team, samples, role));
  pushFact(out, marginWinStreakFact(team, samples, role));
  pushFact(out, heavyLossStreakFact(team, samples, role));
  pushFact(out, goalsWindowFact(team, samples, role, "for"));
  pushFact(out, goalsWindowFact(team, samples, role, "against"));
  pushFact(out, htWinStreakFact(team, samples, role));
  pushFact(out, htUnbeatenFact(team, samples, role));
  pushFact(out, htFtRateFact(team, samples, role, "comeback"));
  pushFact(out, htFtRateFact(team, samples, role, "blow_lead"));
  pushFact(out, firstHalfGoalsLineFact(team, samples, role, "over_05"));
  pushFact(out, firstHalfGoalsLineFact(team, samples, role, "under_05"));
  pushFact(out, homeBttsFact(team, home, role));
  pushFact(out, awayOver25Fact(team, away, role));
  return out;
}

function dedupeFacts(facts: StreakFact[]): StreakFact[] {
  const seen = new Set<string>();
  const out: StreakFact[] = [];
  for (const fact of facts) {
    const key = `${fact.teamRole}|${fact.kind}|${fact.sourceEn}|${JSON.stringify(fact.vars)}`;
    if (seen.has(key)) continue;
    // Avoid near-duplicates: same kind+role
    const soft = `${fact.teamRole}|${fact.kind}`;
    if (seen.has(soft) && fact.kind !== "window_wins") continue;
    seen.add(key);
    seen.add(soft);
    out.push(fact);
  }
  return out;
}

/**
 * Pick up to `maxFacts` strongest honest facts for a fixture card.
 */
export function buildTeamStreakFacts(input: {
  homeTeam: string;
  awayTeam: string;
  homeTeamId: number;
  awayTeamId: number;
  homeSamples: readonly TeamMatchSample[];
  awaySamples: readonly TeamMatchSample[];
  maxFacts?: number;
}): TeamStreakFactsResult {
  const maxFacts = input.maxFacts ?? 3;
  const home = input.homeSamples;
  const away = input.awaySamples;

  const newest = [...home, ...away]
    .map((m) => m.kickoffAt)
    .sort()
    .at(-1) ?? null;

  if (home.length < MIN_WINDOW && away.length < MIN_WINDOW) {
    return { facts: [], updatedAt: newest, insufficient: true };
  }

  const candidates = [
    ...factsForTeam(input.homeTeam, home, "home"),
    ...factsForTeam(input.awayTeam, away, "away"),
    h2hFact(input.homeTeam, input.awayTeam, home, input.awayTeamId),
  ].filter((f): f is StreakFact => Boolean(f));

  const ranked = dedupeFacts(candidates).sort(
    (a, b) => b.score - a.score || b.sampleSize - a.sampleSize,
  );

  // Prefer diversity across sides; relax when only one side has enough samples
  // (team hub) or when the caller asks for a longer list.
  const bothSides =
    home.length >= MIN_WINDOW && away.length >= MIN_WINDOW;
  const maxPerRole = bothSides
    ? Math.max(2, Math.ceil(maxFacts / 2))
    : maxFacts;
  const picked: StreakFact[] = [];
  const roleCount = { home: 0, away: 0, h2h: 0 };
  for (const fact of ranked) {
    if (picked.length >= maxFacts) break;
    if (fact.teamRole !== "h2h" && roleCount[fact.teamRole] >= maxPerRole) {
      continue;
    }
    picked.push(fact);
    roleCount[fact.teamRole] += 1;
  }

  return {
    facts: picked,
    updatedAt: newest,
    insufficient: picked.length === 0,
  };
}

/** Numeric features for offline comparison / future EXPERIMENTAL wiring. */
export type TeamStreakFeatureVector = {
  version: typeof TEAM_STREAK_FACTS_VERSION;
  homeWinStreak: number;
  awayWinStreak: number;
  homeUnbeatenStreak: number;
  awayUnbeatenStreak: number;
  homeScoringStreak: number;
  awayScoringStreak: number;
  homeCleanSheetStreak: number;
  awayCleanSheetStreak: number;
  homeVenueWinRate5: number | null;
  awayVenueWinRate5: number | null;
  sampleHome: number;
  sampleAway: number;
  /** 0..1 confidence from sample sizes (small samples → near 0). */
  reliability: number;
};

export function buildTeamStreakFeatureVector(input: {
  homeSamples: readonly TeamMatchSample[];
  awaySamples: readonly TeamMatchSample[];
}): TeamStreakFeatureVector {
  const home = input.homeSamples;
  const away = input.awaySamples;
  const homeVenue = venueFilter(home, "home");
  const awayVenue = venueFilter(away, "away");
  const homeWin5 = windowOf(homeVenue, PREFERRED_WINDOW);
  const awayWin5 = windowOf(awayVenue, PREFERRED_WINDOW);

  const sampleHome = home.length;
  const sampleAway = away.length;
  const reliability = Math.min(
    1,
    Math.min(sampleHome, sampleAway) / PREFERRED_WINDOW_10,
  );

  return {
    version: TEAM_STREAK_FACTS_VERSION,
    homeWinStreak: streakWhile(home, (m) => m.result === "W"),
    awayWinStreak: streakWhile(away, (m) => m.result === "W"),
    homeUnbeatenStreak: streakWhile(home, (m) => m.result !== "L"),
    awayUnbeatenStreak: streakWhile(away, (m) => m.result !== "L"),
    homeScoringStreak: streakWhile(home, (m) => m.gf > 0),
    awayScoringStreak: streakWhile(away, (m) => m.gf > 0),
    homeCleanSheetStreak: streakWhile(home, (m) => m.ga === 0),
    awayCleanSheetStreak: streakWhile(away, (m) => m.ga === 0),
    homeVenueWinRate5:
      homeWin5.length >= MIN_WINDOW
        ? counts(homeWin5).wins / homeWin5.length
        : null,
    awayVenueWinRate5:
      awayWin5.length >= MIN_WINDOW
        ? counts(awayWin5).wins / awayWin5.length
        : null,
    sampleHome,
    sampleAway,
    reliability,
  };
}

/**
 * Tiny offline soft prior for A/B only. Re-normalizes 1X2 to 100%.
 * weightScale default 0.04 — small sample must not dominate.
 * Returns null when reliability is too low.
 */
export function applyStreakSoftPrior(input: {
  home: number;
  draw: number;
  away: number;
  features: TeamStreakFeatureVector;
  weightScale?: number;
}): { home: number; draw: number; away: number } | null {
  const scale = input.weightScale ?? 0.04;
  const r = input.features.reliability;
  if (r < 0.35) return null;

  let home = input.home;
  let draw = input.draw;
  let away = input.away;

  const homeEdge =
    (input.features.homeWinStreak - input.features.awayWinStreak) * 0.004 +
    (input.features.homeUnbeatenStreak - input.features.awayUnbeatenStreak) *
      0.003 +
    ((input.features.homeVenueWinRate5 ?? 0.33) -
      (input.features.awayVenueWinRate5 ?? 0.33)) *
      0.02;

  const delta = homeEdge * scale * r;
  home += delta;
  away -= delta;

  home = Math.max(0.02, home);
  draw = Math.max(0.02, draw);
  away = Math.max(0.02, away);
  const sum = home + draw + away;
  return {
    home: (home / sum) * 100,
    draw: (draw / sum) * 100,
    away: (away / sum) * 100,
  };
}
