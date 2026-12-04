import {
  GOAL_BUCKETS,
  avg,
  avgLabel,
  countLabel,
  formString,
  goalMinute,
  isLowSample,
  makeNote,
  makeStat,
  nonemptyNums,
  pctLabel,
  periodForWindow,
  pointsOf,
  rate,
  resultOf,
  secondHalfGoals,
  windowSamples,
} from "./helpers";
import type {
  SeriCategoryBlock,
  SeriCategoryId,
  SeriInjuryNote,
  SeriMatchSample,
  SeriNote,
  SeriPeriod,
  SeriPlayerSample,
  SeriRefereeSample,
  SeriScope,
  SeriStatValue,
} from "./types";
import { SERI_NOTLAR_PROVIDER } from "./types";

type SideCtx = {
  teamId: number;
  teamName: string;
  samples: readonly SeriMatchSample[];
  players: readonly SeriPlayerSample[];
  injuries: readonly SeriInjuryNote[];
  scope: SeriScope;
  updatedAt: string | null;
};

function meta(
  sampleSize: number,
  period: SeriPeriod,
  scope: SeriScope,
  updatedAt: string | null,
) {
  return {
    period,
    sampleSize,
    scope,
    provider: SERI_NOTLAR_PROVIDER,
    updatedAt,
    lowSample: isLowSample(sampleSize),
  };
}

function block(
  id: SeriCategoryId,
  titleEn: string,
  stats: SeriStatValue[],
  notes: SeriNote[],
  sampleSize: number,
  period: SeriPeriod,
  scope: SeriScope,
  updatedAt: string | null,
  emptyReasonEn: string | null = null,
): SeriCategoryBlock {
  const available = stats.some((s) => s.available) || notes.length > 0;
  return {
    id,
    titleEn,
    available,
    emptyReasonEn: available ? null : emptyReasonEn ?? "Data not available",
    notes: notes.slice(0, 3),
    stats,
    meta: meta(sampleSize, period, scope, updatedAt),
  };
}

function wdlCounts(samples: readonly SeriMatchSample[]) {
  let w = 0;
  let d = 0;
  let l = 0;
  let pts = 0;
  let gf = 0;
  let ga = 0;
  let scored = 0;
  let conceded = 0;
  let clean = 0;
  let btts = 0;
  for (const s of samples) {
    const r = resultOf(s.gf, s.ga);
    if (r === "W") w += 1;
    else if (r === "D") d += 1;
    else l += 1;
    pts += pointsOf(s.gf, s.ga);
    gf += s.gf;
    ga += s.ga;
    if (s.gf > 0) scored += 1;
    if (s.ga > 0) conceded += 1;
    if (s.ga === 0) clean += 1;
    if (s.gf > 0 && s.ga > 0) btts += 1;
  }
  const n = samples.length;
  return { n, w, d, l, pts, gf, ga, scored, conceded, clean, btts };
}

/** Goal events belonging to the sample team use absolute teamIds from the loader. */
function teamScoredFirst(sample: SeriMatchSample, teamId: number): "for" | "against" | null {
  const goals = [...sample.goalEvents].sort(
    (a, b) => a.elapsed - b.elapsed || (a.extra ?? 0) - (b.extra ?? 0),
  );
  if (!goals.length) return null;
  return goals[0]!.teamId === teamId ? "for" : "against";
}

function leadTrailFromHt(samples: readonly SeriMatchSample[]) {
  let leadN = 0;
  let leadWon = 0;
  let trailN = 0;
  let trailPts = 0;
  for (const s of samples) {
    if (s.htGf == null || s.htGa == null) continue;
    if (s.htGf > s.htGa) {
      leadN += 1;
      if (s.gf > s.ga) leadWon += 1;
    } else if (s.htGf < s.htGa) {
      trailN += 1;
      trailPts += pointsOf(s.gf, s.ga);
    }
  }
  return { leadN, leadWon, trailN, trailPts };
}

export function calcGenelForm(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const c = wdlCounts(samples);
  const stats: SeriStatValue[] = [];
  const notes: SeriNote[] = [];
  if (!c.n) {
    return block(
      "genel",
      "General form",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Not enough finished matches for streak notes.",
    );
  }

  stats.push(
    makeStat({
      key: "form",
      labelEn: "Form (W-D-L)",
      value: `${formString(samples)} (${c.w}-${c.d}-${c.l})`,
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ppg",
      labelEn: "Points per game",
      value: avgLabel(c.pts / c.n),
      rate: Math.min(1, c.pts / (c.n * 3)),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "gf_avg",
      labelEn: "Goals for (avg)",
      value: avgLabel(c.gf / c.n),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ga_avg",
      labelEn: "Goals against (avg)",
      value: avgLabel(c.ga / c.n),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "gd",
      labelEn: "Goal difference",
      value: `${c.gf - c.ga >= 0 ? "+" : ""}${c.gf - c.ga}`,
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "scored_rate",
      labelEn: "Scored in match",
      value: pctLabel(rate(c.scored, c.n)),
      rate: rate(c.scored, c.n),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "conceded_rate",
      labelEn: "Conceded in match",
      value: pctLabel(rate(c.conceded, c.n)),
      rate: rate(c.conceded, c.n),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "clean_sheet",
      labelEn: "Clean sheet rate",
      value: pctLabel(rate(c.clean, c.n)),
      rate: rate(c.clean, c.n),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "btts",
      labelEn: "BTTS rate",
      value: pctLabel(rate(c.btts, c.n)),
      rate: rate(c.btts, c.n),
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
  );

  // First goal → result (events)
  let firstFor = 0;
  let firstForWon = 0;
  let firstAgainst = 0;
  let firstAgainstPts = 0;
  let firstUsable = 0;
  for (const s of samples) {
    const who = teamScoredFirst(s, ctx.teamId);
    if (!who) continue;
    firstUsable += 1;
    if (who === "for") {
      firstFor += 1;
      if (s.gf > s.ga) firstForWon += 1;
    } else {
      firstAgainst += 1;
      firstAgainstPts += pointsOf(s.gf, s.ga);
    }
  }
  if (firstUsable > 0) {
    stats.push(
      makeStat({
        key: "first_goal_win",
        labelEn: "Win after scoring first",
        value: pctLabel(rate(firstForWon, firstFor || 1)),
        rate: firstFor ? rate(firstForWon, firstFor) : null,
        sampleSize: firstFor,
        period,
        scope: ctx.scope,
      }),
      makeStat({
        key: "trail_ppg",
        labelEn: "Points after conceding first",
        value: firstAgainst ? avgLabel(firstAgainstPts / firstAgainst) : null,
        sampleSize: firstAgainst,
        period,
        scope: ctx.scope,
      }),
    );
  } else {
    stats.push(
      makeStat({
        key: "first_goal_win",
        labelEn: "Win after scoring first",
        value: null,
        sampleSize: 0,
        period,
        scope: ctx.scope,
      }),
    );
  }

  const lt = leadTrailFromHt(samples);
  if (lt.leadN > 0) {
    stats.push(
      makeStat({
        key: "ht_lead_win",
        labelEn: "Win when leading at HT",
        value: pctLabel(rate(lt.leadWon, lt.leadN)),
        rate: rate(lt.leadWon, lt.leadN),
        sampleSize: lt.leadN,
        period,
        scope: ctx.scope,
      }),
    );
  }
  if (lt.trailN > 0) {
    stats.push(
      makeStat({
        key: "ht_trail_ppg",
        labelEn: "Points when trailing at HT",
        value: avgLabel(lt.trailPts / lt.trailN),
        sampleSize: lt.trailN,
        period,
        scope: ctx.scope,
      }),
    );
  }

  notes.push(
    makeNote({
      sourceEn: "{team} form in last {n}: {form} ({w}-{d}-{l}).",
      vars: {
        team: ctx.teamName,
        n: String(c.n),
        form: formString(samples),
        w: String(c.w),
        d: String(c.d),
        l: String(c.l),
      },
      sampleSize: c.n,
      period,
      scope: ctx.scope,
    }),
  );
  if (c.btts / c.n >= 0.6) {
    notes.push(
      makeNote({
        sourceEn: "BTTS in {k} of last {n} matches ({pct}).",
        vars: {
          k: String(c.btts),
          n: String(c.n),
          pct: pctLabel(rate(c.btts, c.n)) ?? "",
        },
        sampleSize: c.n,
        period,
        scope: ctx.scope,
      }),
    );
  }
  if (c.clean / c.n >= 0.4) {
    notes.push(
      makeNote({
        sourceEn: "Clean sheets in {k} of last {n} ({pct}).",
        vars: {
          k: String(c.clean),
          n: String(c.n),
          pct: pctLabel(rate(c.clean, c.n)) ?? "",
        },
        sampleSize: c.n,
        period,
        scope: ctx.scope,
      }),
    );
  }

  return block("genel", "General form", stats, notes, c.n, period, ctx.scope, ctx.updatedAt);
}

export function calcSaha(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const home = windowSamples(ctx.samples, preferred, "home", ctx.scope);
  const away = windowSamples(ctx.samples, preferred, "away", ctx.scope);
  const period = periodForWindow(Math.max(home.length, away.length, preferred));
  const stats: SeriStatValue[] = [];
  const notes: SeriNote[] = [];

  for (const [venue, list] of [
    ["home", home],
    ["away", away],
  ] as const) {
    const c = wdlCounts(list);
    const venueLabel = venue === "home" ? "Home" : "Away";
    if (!c.n) {
      stats.push(
        makeStat({
          key: `${venue}_form`,
          labelEn: `${venueLabel} form`,
          value: null,
          sampleSize: 0,
          period,
          scope: ctx.scope,
          venue,
        }),
      );
      continue;
    }
    stats.push(
      makeStat({
        key: `${venue}_form`,
        labelEn: `${venueLabel} form (W-D-L)`,
        value: `${formString(list)} (${c.w}-${c.d}-${c.l})`,
        sampleSize: c.n,
        period,
        scope: ctx.scope,
        venue,
      }),
      makeStat({
        key: `${venue}_ppg`,
        labelEn: `${venueLabel} points per game`,
        value: avgLabel(c.pts / c.n),
        rate: Math.min(1, c.pts / (c.n * 3)),
        sampleSize: c.n,
        period,
        scope: ctx.scope,
        venue,
      }),
      makeStat({
        key: `${venue}_gf`,
        labelEn: `${venueLabel} goals for (avg)`,
        value: avgLabel(c.gf / c.n),
        sampleSize: c.n,
        period,
        scope: ctx.scope,
        venue,
      }),
      makeStat({
        key: `${venue}_ga`,
        labelEn: `${venueLabel} goals against (avg)`,
        value: avgLabel(c.ga / c.n),
        sampleSize: c.n,
        period,
        scope: ctx.scope,
        venue,
      }),
    );

    const corners = nonemptyNums(list, (s) => s.corners);
    const shots = nonemptyNums(list, (s) => s.shots);
    const cards = nonemptyNums(list, (s) => s.yellowCards);
    stats.push(
      makeStat({
        key: `${venue}_corners`,
        labelEn: `${venueLabel} corners (avg)`,
        value: corners.length ? avgLabel(avg(corners)) : null,
        sampleSize: corners.length,
        period,
        scope: ctx.scope,
        venue,
      }),
      makeStat({
        key: `${venue}_shots`,
        labelEn: `${venueLabel} shots (avg)`,
        value: shots.length ? avgLabel(avg(shots)) : null,
        sampleSize: shots.length,
        period,
        scope: ctx.scope,
        venue,
      }),
      makeStat({
        key: `${venue}_cards`,
        labelEn: `${venueLabel} yellow cards (avg)`,
        value: cards.length ? avgLabel(avg(cards)) : null,
        sampleSize: cards.length,
        period,
        scope: ctx.scope,
        venue,
      }),
    );

    const htOk = list.filter((s) => s.htGf != null && s.htGa != null);
    if (htOk.length) {
      const htW = htOk.filter((s) => (s.htGf as number) > (s.htGa as number)).length;
      const htD = htOk.filter((s) => s.htGf === s.htGa).length;
      const htL = htOk.length - htW - htD;
      stats.push(
        makeStat({
          key: `${venue}_ht`,
          labelEn: `${venueLabel} HT W-D-L`,
          value: `${htW}-${htD}-${htL}`,
          sampleSize: htOk.length,
          period,
          scope: ctx.scope,
          venue,
        }),
      );
    }

    if (c.n >= 3) {
      notes.push(
        makeNote({
          sourceEn:
            venue === "home"
              ? "{team} home last {n}: {form} ({w}-{d}-{l})."
              : "{team} away last {n}: {form} ({w}-{d}-{l}).",
          vars: {
            team: ctx.teamName,
            n: String(c.n),
            form: formString(list),
            w: String(c.w),
            d: String(c.d),
            l: String(c.l),
          },
          sampleSize: c.n,
          period,
          scope: ctx.scope,
        }),
      );
    }
  }

  const n = Math.max(home.length, away.length);
  return block(
    "saha",
    "Home / Away",
    stats,
    notes,
    n,
    period,
    ctx.scope,
    ctx.updatedAt,
    n ? null : "Not enough finished matches for streak notes.",
  );
}

function halfBlock(
  id: "ilk_yari" | "ikinci_yari",
  titleEn: string,
  ctx: SideCtx,
  preferred: number,
  pick: (s: SeriMatchSample) => { gf: number; ga: number } | null,
): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const rows: Array<{ gf: number; ga: number }> = [];
  for (const s of samples) {
    const h = pick(s);
    if (h) rows.push(h);
  }
  if (!rows.length) {
    return block(
      id,
      titleEn,
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }
  let w = 0;
  let d = 0;
  let l = 0;
  let gf = 0;
  let ga = 0;
  let scored = 0;
  let conceded = 0;
  let over05 = 0;
  let over15 = 0;
  let btts = 0;
  const scoreMap = new Map<string, number>();
  for (const r of rows) {
    const res = resultOf(r.gf, r.ga);
    if (res === "W") w += 1;
    else if (res === "D") d += 1;
    else l += 1;
    gf += r.gf;
    ga += r.ga;
    if (r.gf > 0) scored += 1;
    if (r.ga > 0) conceded += 1;
    if (r.gf + r.ga > 0.5) over05 += 1;
    if (r.gf + r.ga > 1.5) over15 += 1;
    if (r.gf > 0 && r.ga > 0) btts += 1;
    const key = `${r.gf}-${r.ga}`;
    scoreMap.set(key, (scoreMap.get(key) ?? 0) + 1);
  }
  const n = rows.length;
  const topScores = [...scoreMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k, v]) => `${k} (${v})`)
    .join(", ");

  const stats: SeriStatValue[] = [
    makeStat({
      key: "ht_form",
      labelEn: "Half W-D-L",
      value: `${w}-${d}-${l}`,
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_gf",
      labelEn: "Half goals for (avg)",
      value: avgLabel(gf / n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_ga",
      labelEn: "Half goals against (avg)",
      value: avgLabel(ga / n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_scored",
      labelEn: "Scored in half",
      value: pctLabel(rate(scored, n)),
      rate: rate(scored, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_conceded",
      labelEn: "Conceded in half",
      value: pctLabel(rate(conceded, n)),
      rate: rate(conceded, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_o05",
      labelEn: "Half over 0.5",
      value: pctLabel(rate(over05, n)),
      rate: rate(over05, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_o15",
      labelEn: "Half over 1.5",
      value: pctLabel(rate(over15, n)),
      rate: rate(over15, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_btts",
      labelEn: "Half BTTS",
      value: pctLabel(rate(btts, n)),
      rate: rate(btts, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_scores",
      labelEn: "Most common half scores",
      value: topScores || null,
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
  ];

  // Early goals for 1H only
  if (id === "ilk_yari") {
    let g115 = 0;
    let g130 = 0;
    let eventMatches = 0;
    for (const s of samples) {
      const own = s.goalEvents.filter((g) => g.teamId === ctx.teamId);
      if (!s.goalEvents.length) continue;
      eventMatches += 1;
      if (own.some((g) => g.elapsed < 16)) g115 += 1;
      if (own.some((g) => g.elapsed < 31)) g130 += 1;
    }
    stats.push(
      makeStat({
        key: "goals_1_15",
        labelEn: "Scored in minutes 1–15",
        value: eventMatches ? pctLabel(rate(g115, eventMatches)) : null,
        rate: eventMatches ? rate(g115, eventMatches) : null,
        sampleSize: eventMatches,
        period,
        scope: ctx.scope,
      }),
      makeStat({
        key: "goals_1_30",
        labelEn: "Scored in minutes 1–30",
        value: eventMatches ? pctLabel(rate(g130, eventMatches)) : null,
        rate: eventMatches ? rate(g130, eventMatches) : null,
        sampleSize: eventMatches,
        period,
        scope: ctx.scope,
      }),
    );
  }

  if (id === "ikinci_yari") {
    let after60 = 0;
    let eventMatches = 0;
    let holdLead = 0;
    let holdN = 0;
    for (const s of samples) {
      const own = s.goalEvents.filter((g) => g.teamId === ctx.teamId);
      if (s.goalEvents.length) {
        eventMatches += 1;
        if (own.some((g) => g.elapsed >= 60)) after60 += 1;
      }
      if (s.htGf != null && s.htGa != null && s.htGf > s.htGa) {
        holdN += 1;
        if (s.gf > s.ga) holdLead += 1;
      }
    }
    stats.push(
      makeStat({
        key: "goals_after_60",
        labelEn: "Scored after 60'",
        value: eventMatches ? pctLabel(rate(after60, eventMatches)) : null,
        rate: eventMatches ? rate(after60, eventMatches) : null,
        sampleSize: eventMatches,
        period,
        scope: ctx.scope,
      }),
      makeStat({
        key: "hold_ht_lead",
        labelEn: "Hold HT lead to FT win",
        value: holdN ? pctLabel(rate(holdLead, holdN)) : null,
        rate: holdN ? rate(holdLead, holdN) : null,
        sampleSize: holdN,
        period,
        scope: ctx.scope,
      }),
    );
  }

  const notes: SeriNote[] = [
    makeNote({
      sourceEn: "{team} {half} last {n}: {w}-{d}-{l}, {gf} GF avg.",
      vars: {
        team: ctx.teamName,
        half: id === "ilk_yari" ? "1H" : "2H",
        n: String(n),
        w: String(w),
        d: String(d),
        l: String(l),
        gf: avgLabel(gf / n) ?? "0",
      },
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
  ];

  return block(id, titleEn, stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

export function calcIlkYari(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  return halfBlock("ilk_yari", "First half", ctx, preferred, (s) =>
    s.htGf != null && s.htGa != null ? { gf: s.htGf, ga: s.htGa } : null,
  );
}

export function calcIkinciYari(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  return halfBlock("ikinci_yari", "Second half", ctx, preferred, (s) => {
    const h = secondHalfGoals(s);
    return h.gf != null && h.ga != null ? { gf: h.gf, ga: h.ga } : null;
  });
}

export function calcGolDakikalari(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const withEvents = samples.filter((s) => s.goalEvents.length > 0);
  if (!withEvents.length) {
    return block(
      "gol_dakikalari",
      "Goal minutes",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }

  const forBuckets = Object.fromEntries(GOAL_BUCKETS.map((b) => [b, 0])) as Record<
    string,
    number
  >;
  const againstBuckets = { ...forBuckets };
  const forMatchBuckets = { ...forBuckets };
  const againstMatchBuckets = { ...forBuckets };
  let htFor = 0;
  let h2For = 0;
  let htAgainst = 0;
  let h2Against = 0;

  for (const s of withEvents) {
    const seenFor = new Set<string>();
    const seenAgainst = new Set<string>();
    for (const g of s.goalEvents) {
      const bucket = goalMinute(g.elapsed);
      const isFor = g.teamId === ctx.teamId;
      if (isFor) {
        forBuckets[bucket] = (forBuckets[bucket] ?? 0) + 1;
        if (!seenFor.has(bucket)) {
          forMatchBuckets[bucket] = (forMatchBuckets[bucket] ?? 0) + 1;
          seenFor.add(bucket);
        }
        if (g.elapsed <= 45) htFor += 1;
        else h2For += 1;
      } else {
        againstBuckets[bucket] = (againstBuckets[bucket] ?? 0) + 1;
        if (!seenAgainst.has(bucket)) {
          againstMatchBuckets[bucket] = (againstMatchBuckets[bucket] ?? 0) + 1;
          seenAgainst.add(bucket);
        }
        if (g.elapsed <= 45) htAgainst += 1;
        else h2Against += 1;
      }
    }
  }

  const n = withEvents.length;
  const stats: SeriStatValue[] = [];
  for (const bucket of GOAL_BUCKETS) {
    const scored = forBuckets[bucket] ?? 0;
    const conceded = againstBuckets[bucket] ?? 0;
    stats.push(
      makeStat({
        key: `for_${bucket}`,
        labelEn: `Goals scored ${bucket}`,
        value: `${scored} (${avgLabel(scored / n)} / match)`,
        rate: rate(forMatchBuckets[bucket] ?? 0, n),
        sampleSize: n,
        period,
        scope: ctx.scope,
      }),
      makeStat({
        key: `against_${bucket}`,
        labelEn: `Goals conceded ${bucket}`,
        value: `${conceded} (${avgLabel(conceded / n)} / match)`,
        rate: rate(againstMatchBuckets[bucket] ?? 0, n),
        sampleSize: n,
        period,
        scope: ctx.scope,
      }),
    );
  }
  stats.push(
    makeStat({
      key: "ht_summary",
      labelEn: "1H goals for / against",
      value: `${htFor} / ${htAgainst}`,
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "h2_summary",
      labelEn: "2H goals for / against",
      value: `${h2For} / ${h2Against}`,
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
  );

  const topBucket = GOAL_BUCKETS.map((b) => [b, forBuckets[b] ?? 0] as const).sort(
    (a, b) => b[1] - a[1],
  )[0];
  const notes: SeriNote[] = topBucket
    ? [
        makeNote({
          sourceEn: "{team} scored most often in minutes {bucket} ({count} in last {n}).",
          vars: {
            team: ctx.teamName,
            bucket: topBucket[0],
            count: String(topBucket[1]),
            n: String(n),
          },
          sampleSize: n,
          period,
          scope: ctx.scope,
        }),
      ]
    : [];

  return block("gol_dakikalari", "Goal minutes", stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

export function calcSkorDagilimi(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  if (!samples.length) {
    return block(
      "skor_dagilimi",
      "Score & goal distribution",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Not enough finished matches for streak notes.",
    );
  }
  const scoreMap = new Map<string, number>();
  const homeScores = new Map<string, number>();
  const awayScores = new Map<string, number>();
  let t01 = 0;
  let t23 = 0;
  let t46 = 0;
  let t7 = 0;
  let o15 = 0;
  let o25 = 0;
  let o35 = 0;
  let team0 = 0;
  let team1 = 0;
  let team2 = 0;
  let team3p = 0;
  let btts = 0;
  const htMap = new Map<string, number>();

  for (const s of samples) {
    const key = `${s.gf}-${s.ga}`;
    scoreMap.set(key, (scoreMap.get(key) ?? 0) + 1);
    if (s.venue === "home") homeScores.set(key, (homeScores.get(key) ?? 0) + 1);
    else awayScores.set(key, (awayScores.get(key) ?? 0) + 1);
    const total = s.gf + s.ga;
    if (total <= 1) t01 += 1;
    else if (total <= 3) t23 += 1;
    else if (total <= 6) t46 += 1;
    else t7 += 1;
    if (total > 1.5) o15 += 1;
    if (total > 2.5) o25 += 1;
    if (total > 3.5) o35 += 1;
    if (s.gf > 0 && s.ga > 0) btts += 1;
    if (s.gf === 0) team0 += 1;
    else if (s.gf === 1) team1 += 1;
    else if (s.gf === 2) team2 += 1;
    else team3p += 1;
    if (s.htGf != null && s.htGa != null) {
      const hk = `${s.htGf}-${s.htGa}`;
      htMap.set(hk, (htMap.get(hk) ?? 0) + 1);
    }
  }
  const n = samples.length;
  const top = (map: Map<string, number>) =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k, v]) => `${k}×${v}`)
      .join(", ") || null;

  const stats: SeriStatValue[] = [
    makeStat({
      key: "top_scores",
      labelEn: "Most common FT scores",
      value: top(scoreMap),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "home_scores",
      labelEn: "Common scores (home games)",
      value: top(homeScores),
      sampleSize: [...homeScores.values()].reduce((a, b) => a + b, 0),
      period,
      scope: ctx.scope,
      venue: "home",
    }),
    makeStat({
      key: "away_scores",
      labelEn: "Common scores (away games)",
      value: top(awayScores),
      sampleSize: [...awayScores.values()].reduce((a, b) => a + b, 0),
      period,
      scope: ctx.scope,
      venue: "away",
    }),
    makeStat({
      key: "goals_0_1",
      labelEn: "Total goals 0–1",
      value: pctLabel(rate(t01, n)),
      rate: rate(t01, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "goals_2_3",
      labelEn: "Total goals 2–3",
      value: pctLabel(rate(t23, n)),
      rate: rate(t23, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "goals_4_6",
      labelEn: "Total goals 4–6",
      value: pctLabel(rate(t46, n)),
      rate: rate(t46, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "goals_7p",
      labelEn: "Total goals 7+",
      value: pctLabel(rate(t7, n)),
      rate: rate(t7, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "o15",
      labelEn: "Over 1.5",
      value: pctLabel(rate(o15, n)),
      rate: rate(o15, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "o25",
      labelEn: "Over 2.5",
      value: pctLabel(rate(o25, n)),
      rate: rate(o25, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "o35",
      labelEn: "Over 3.5",
      value: pctLabel(rate(o35, n)),
      rate: rate(o35, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "btts",
      labelEn: "BTTS rate",
      value: pctLabel(rate(btts, n)),
      rate: rate(btts, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "team_goals",
      labelEn: "Team goals 0 / 1 / 2 / 3+",
      value: `${team0}/${team1}/${team2}/${team3p}`,
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_scores",
      labelEn: "Most common HT scores",
      value: top(htMap),
      sampleSize: [...htMap.values()].reduce((a, b) => a + b, 0),
      period,
      scope: ctx.scope,
    }),
  ];

  const notes: SeriNote[] = [
    makeNote({
      sourceEn: "Over 2.5 in {k} of last {n} ({pct}).",
      vars: {
        k: String(o25),
        n: String(n),
        pct: pctLabel(rate(o25, n)) ?? "",
      },
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
  ];

  return block("skor_dagilimi", "Score & goal distribution", stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

function marketLineRates(
  values: number[],
  lines: number[],
): Array<{ line: number; over: number; n: number }> {
  return lines.map((line) => ({
    line,
    over: values.filter((v) => v > line).length,
    n: values.length,
  }));
}

export function calcKorner(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const forVals = nonemptyNums(samples, (s) => s.corners);
  const againstVals = nonemptyNums(samples, (s) => s.oppCorners);
  if (!forVals.length) {
    return block(
      "korner",
      "Corners",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }
  const totals: number[] = [];
  for (const s of samples) {
    if (s.corners != null && s.oppCorners != null) totals.push(s.corners + s.oppCorners);
  }
  const n = forVals.length;
  const stats: SeriStatValue[] = [
    makeStat({
      key: "corners_for",
      labelEn: "Corners for (avg)",
      value: avgLabel(avg(forVals)),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "corners_against",
      labelEn: "Corners against (avg)",
      value: againstVals.length ? avgLabel(avg(againstVals)) : null,
      sampleSize: againstVals.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "corners_total",
      labelEn: "Match corners (avg)",
      value: totals.length ? avgLabel(avg(totals)) : null,
      sampleSize: totals.length,
      period,
      scope: ctx.scope,
    }),
  ];

  for (const venue of ["home", "away"] as const) {
    const list = windowSamples(ctx.samples, preferred, venue, ctx.scope);
    const vals = nonemptyNums(list, (s) => s.corners);
    stats.push(
      makeStat({
        key: `corners_${venue}`,
        labelEn: `${venue === "home" ? "Home" : "Away"} corners (avg)`,
        value: vals.length ? avgLabel(avg(vals)) : null,
        sampleSize: vals.length,
        period,
        scope: ctx.scope,
        venue,
      }),
    );
  }

  for (const { line, over, n: ln } of marketLineRates(totals, [7.5, 8.5, 9.5, 10.5])) {
    stats.push(
      makeStat({
        key: `corners_o${line}`,
        labelEn: `Total corners over ${line}`,
        value: ln ? pctLabel(rate(over, ln)) : null,
        rate: ln ? rate(over, ln) : null,
        sampleSize: ln,
        period,
        scope: ctx.scope,
      }),
    );
  }
  for (const thr of [3, 4, 5]) {
    const hit = forVals.filter((v) => v >= thr).length;
    stats.push(
      makeStat({
        key: `team_corners_ge_${thr}`,
        labelEn: `Team corners ≥ ${thr}`,
        value: pctLabel(rate(hit, n)),
        rate: rate(hit, n),
        sampleSize: n,
        period,
        scope: ctx.scope,
      }),
    );
  }

  // HT/2H and first corner — events usually lack corner timestamps in API-Football
  stats.push(
    makeStat({
      key: "corners_ht",
      labelEn: "HT corners",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "first_corner",
      labelEn: "First corner",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
  );

  const notes: SeriNote[] = [
    makeNote({
      sourceEn: "{team} averages {avg} corners in last {n}.",
      vars: {
        team: ctx.teamName,
        avg: avgLabel(avg(forVals)) ?? "—",
        n: String(n),
      },
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
  ];

  return block("korner", "Corners", stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

export function calcSut(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const shots = nonemptyNums(samples, (s) => s.shots);
  const sot = nonemptyNums(samples, (s) => s.shotsOnTarget);
  const opp = nonemptyNums(samples, (s) => s.oppShots);
  const poss = nonemptyNums(samples, (s) => s.possession);
  if (!shots.length && !sot.length) {
    return block(
      "sut",
      "Shots & attack",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }
  const n = Math.max(shots.length, sot.length);
  let conversion: number | null = null;
  const gfSum = samples.reduce((a, s) => a + s.gf, 0);
  const sotSum = sot.reduce((a, b) => a + b, 0);
  if (sotSum > 0) conversion = gfSum / sotSum;

  const stats: SeriStatValue[] = [
    makeStat({
      key: "shots",
      labelEn: "Shots (avg)",
      value: shots.length ? avgLabel(avg(shots)) : null,
      sampleSize: shots.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "sot",
      labelEn: "Shots on target (avg)",
      value: sot.length ? avgLabel(avg(sot)) : null,
      sampleSize: sot.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "conversion",
      labelEn: "Shot conversion (goals / SoT)",
      value: conversion != null ? pctLabel(conversion) : null,
      rate: conversion,
      sampleSize: sot.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "opp_shots",
      labelEn: "Opponent shots (avg)",
      value: opp.length ? avgLabel(avg(opp)) : null,
      sampleSize: opp.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "possession",
      labelEn: "Possession (avg)",
      value: poss.length ? pctLabel((avg(poss) ?? 0) / 100) : null,
      rate: poss.length ? (avg(poss) ?? 0) / 100 : null,
      sampleSize: poss.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "box_shots",
      labelEn: "Shots inside box",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "big_chances",
      labelEn: "Big chances",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "ht_shots",
      labelEn: "HT / 2H shots",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
  ];

  const notes: SeriNote[] = shots.length
    ? [
        makeNote({
          sourceEn: "{team} averages {avg} shots in last {n}.",
          vars: {
            team: ctx.teamName,
            avg: avgLabel(avg(shots)) ?? "—",
            n: String(shots.length),
          },
          sampleSize: shots.length,
          period,
          scope: ctx.scope,
        }),
      ]
    : [];

  return block("sut", "Shots & attack", stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

export function calcKart(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const yellows = nonemptyNums(samples, (s) => s.yellowCards);
  const reds = nonemptyNums(samples, (s) => s.redCards);
  const fouls = nonemptyNums(samples, (s) => s.fouls);
  if (!yellows.length && !reds.length && !fouls.length) {
    return block(
      "kart",
      "Cards & fouls",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }
  const totals: number[] = [];
  for (const s of samples) {
    if (s.yellowCards != null && s.oppYellowCards != null) {
      totals.push(
        s.yellowCards +
          (s.redCards ?? 0) +
          s.oppYellowCards +
          (s.oppRedCards ?? 0),
      );
    }
  }
  const n = Math.max(yellows.length, reds.length, fouls.length);
  const stats: SeriStatValue[] = [
    makeStat({
      key: "yellow_avg",
      labelEn: "Yellow cards (avg)",
      value: yellows.length ? avgLabel(avg(yellows)) : null,
      sampleSize: yellows.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "foul_avg",
      labelEn: "Fouls (avg)",
      value: fouls.length ? avgLabel(avg(fouls)) : null,
      sampleSize: fouls.length,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "red_avg",
      labelEn: "Red cards (avg)",
      value: reds.length ? avgLabel(avg(reds)) : null,
      sampleSize: reds.length,
      period,
      scope: ctx.scope,
    }),
  ];
  for (const venue of ["home", "away"] as const) {
    const list = windowSamples(ctx.samples, preferred, venue, ctx.scope);
    const y = nonemptyNums(list, (s) => s.yellowCards);
    stats.push(
      makeStat({
        key: `yellow_${venue}`,
        labelEn: `${venue === "home" ? "Home" : "Away"} yellows (avg)`,
        value: y.length ? avgLabel(avg(y)) : null,
        sampleSize: y.length,
        period,
        scope: ctx.scope,
        venue,
      }),
    );
  }
  for (const { line, over, n: ln } of marketLineRates(totals, [2.5, 3.5, 4.5])) {
    stats.push(
      makeStat({
        key: `cards_o${line}`,
        labelEn: `Total cards over ${line}`,
        value: ln ? pctLabel(rate(over, ln)) : null,
        rate: ln ? rate(over, ln) : null,
        sampleSize: ln,
        period,
        scope: ctx.scope,
      }),
    );
  }
  for (const thr of [1, 2]) {
    const hit = yellows.filter((v) => v >= thr).length;
    stats.push(
      makeStat({
        key: `team_cards_ge_${thr}`,
        labelEn: `Team cards ≥ ${thr}`,
        value: yellows.length ? pctLabel(rate(hit, yellows.length)) : null,
        rate: yellows.length ? rate(hit, yellows.length) : null,
        sampleSize: yellows.length,
        period,
        scope: ctx.scope,
      }),
    );
  }

  // 1H / 2H card rates from Neon match events only (no invented splits).
  const eventSamples = samples.filter((s) => s.cardEvents.length > 0);
  let htHits = 0;
  let h2Hits = 0;
  for (const s of eventSamples) {
    const own = s.cardEvents.filter((ev) => ev.teamId === ctx.teamId);
    if (own.some((ev) => ev.elapsed <= 45)) htHits += 1;
    if (own.some((ev) => ev.elapsed > 45)) h2Hits += 1;
  }
  const eventN = eventSamples.length;
  stats.push(
    makeStat({
      key: "ht_cards_rate",
      labelEn: "First-half card rate",
      value: eventN ? pctLabel(rate(htHits, eventN)) : null,
      rate: eventN ? rate(htHits, eventN) : null,
      sampleSize: eventN,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "h2_cards_rate",
      labelEn: "Second-half card rate",
      value: eventN ? pctLabel(rate(h2Hits, eventN)) : null,
      rate: eventN ? rate(h2Hits, eventN) : null,
      sampleSize: eventN,
      period,
      scope: ctx.scope,
    }),
  );

  const notes: SeriNote[] = yellows.length
    ? [
        makeNote({
          sourceEn: "{team} averages {avg} yellow cards in last {n}.",
          vars: {
            team: ctx.teamName,
            avg: avgLabel(avg(yellows)) ?? "—",
            n: String(yellows.length),
          },
          sampleSize: yellows.length,
          period,
          scope: ctx.scope,
        }),
      ]
    : [];

  return block("kart", "Cards & fouls", stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

export function calcPenalti(ctx: SideCtx, preferred = 10): SeriCategoryBlock {
  const samples = windowSamples(ctx.samples, preferred, "overall", ctx.scope);
  const period = periodForWindow(samples.length || preferred);
  const withPen = samples.filter(
    (s) => s.penaltiesScored + s.penaltiesMissed + s.penaltiesConceded > 0 ||
      s.goalEvents.some((g) => (g.detail ?? "").toLowerCase().includes("penalty")),
  );
  // Always compute rates over window even if zero — but label low sample.
  const n = samples.length;
  if (!n) {
    return block(
      "penalti",
      "Penalties & set pieces",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }
  const scored = samples.reduce((a, s) => a + s.penaltiesScored, 0);
  const missed = samples.reduce((a, s) => a + s.penaltiesMissed, 0);
  const conceded = samples.reduce((a, s) => a + s.penaltiesConceded, 0);
  const matchesWith = withPen.length;
  const taken = scored + missed;

  const stats: SeriStatValue[] = [
    makeStat({
      key: "pen_matches",
      labelEn: "Matches with a penalty",
      value: countLabel(matchesWith, n),
      rate: rate(matchesWith, n),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "pen_scored",
      labelEn: "Penalties scored",
      value: String(scored),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "pen_taken",
      labelEn: "Penalties taken / scored",
      value: taken ? `${scored}/${taken}` : matchesWith === 0 ? "0" : null,
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "pen_conceded",
      labelEn: "Penalties conceded",
      value: String(conceded),
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
    makeStat({
      key: "set_piece_goals",
      labelEn: "Set-piece / corner goals",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
  ];

  const notes: SeriNote[] = [
    makeNote({
      sourceEn:
        matchesWith === 0
          ? "No verified penalties in the last {n} matches (sample {n})."
          : "Penalties in {k} of last {n} matches — small-sample context only.",
      vars: { k: String(matchesWith), n: String(n) },
      sampleSize: n,
      period,
      scope: ctx.scope,
    }),
  ];

  return block("penalti", "Penalties & set pieces", stats, notes, n, period, ctx.scope, ctx.updatedAt);
}

export function calcOyuncular(ctx: SideCtx): SeriCategoryBlock {
  const period: SeriPeriod = "last10";
  const teamPlayers = ctx.players.filter((p) => p.teamId === ctx.teamId);
  if (!teamPlayers.length) {
    return block(
      "oyuncular",
      "Players",
      [],
      [],
      0,
      period,
      ctx.scope,
      ctx.updatedAt,
      "Data not available",
    );
  }

  type Agg = {
    playerId: number;
    name: string;
    matches: number;
    starts: number;
    minutes: number;
    goals: number;
    assists: number;
    shots: number;
    yellow: number;
    red: number;
  };
  const byId = new Map<number, Agg>();
  for (const p of teamPlayers) {
    const cur = byId.get(p.playerId) ?? {
      playerId: p.playerId,
      name: p.playerName,
      matches: 0,
      starts: 0,
      minutes: 0,
      goals: 0,
      assists: 0,
      shots: 0,
      yellow: 0,
      red: 0,
    };
    cur.matches += 1;
    if (p.starter) cur.starts += 1;
    cur.minutes += p.minutes;
    cur.goals += p.goals;
    cur.assists += p.assists;
    cur.shots += p.shots;
    cur.yellow += p.yellowCards;
    cur.red += p.redCards;
    byId.set(p.playerId, cur);
  }

  const ranked = [...byId.values()]
    .filter((p) => p.minutes > 0)
    .sort((a, b) => b.goals + b.assists - (a.goals + a.assists) || b.minutes - a.minutes)
    .slice(0, 8);

  const stats: SeriStatValue[] = ranked.map((p) =>
    makeStat({
      key: `player_${p.playerId}`,
      labelEn: p.name,
      value: `${p.goals}G ${p.assists}A · ${p.starts}/${p.matches} XI · ${p.minutes}' · ${p.yellow}Y`,
      sampleSize: p.matches,
      period,
      scope: ctx.scope,
    }),
  );

  for (const inj of ctx.injuries.filter((i) => i.teamId === ctx.teamId).slice(0, 5)) {
    stats.push(
      makeStat({
        key: `injury_${inj.playerId}`,
        labelEn: `Injury / absence: ${inj.playerName}`,
        value: inj.injuryType ?? inj.status,
        sampleSize: 1,
        period,
        scope: ctx.scope,
      }),
    );
  }

  stats.push(
    makeStat({
      key: "ht_contrib",
      labelEn: "HT / 2H player contribution",
      value: null,
      sampleSize: 0,
      period,
      scope: ctx.scope,
    }),
  );

  const top = ranked[0];
  const notes: SeriNote[] = top
    ? [
        makeNote({
          sourceEn:
            "Verified recent minutes only — {name}: {g}G {a}A in {n} matches (not a predicted XI).",
          vars: {
            name: top.name,
            g: String(top.goals),
            a: String(top.assists),
            n: String(top.matches),
          },
          sampleSize: top.matches,
          period,
          scope: ctx.scope,
        }),
      ]
    : [];

  return block(
    "oyuncular",
    "Players",
    stats,
    notes,
    ranked.length,
    period,
    ctx.scope,
    ctx.updatedAt,
  );
}

export function calcHakem(
  refereeName: string | null,
  samples: readonly SeriRefereeSample[],
  updatedAt: string | null,
): SeriCategoryBlock {
  const period: SeriPeriod = "career";
  if (!refereeName?.trim() || !samples.length) {
    return block(
      "hakem",
      "Referee",
      [],
      [],
      0,
      period,
      "referee",
      updatedAt,
      "Data not available",
    );
  }
  const n = samples.length;
  const yellow = samples.reduce((a, s) => a + s.yellowCards, 0);
  const red = samples.reduce((a, s) => a + s.redCards, 0);
  const fouls = samples.reduce((a, s) => a + s.fouls, 0);
  const stats: SeriStatValue[] = [
    makeStat({
      key: "ref_name",
      labelEn: "Referee",
      value: refereeName,
      sampleSize: n,
      period,
      scope: "referee",
    }),
    makeStat({
      key: "ref_yellow",
      labelEn: "Yellow cards (avg / match)",
      value: avgLabel(yellow / n),
      sampleSize: n,
      period,
      scope: "referee",
    }),
    makeStat({
      key: "ref_red",
      labelEn: "Red cards (avg / match)",
      value: avgLabel(red / n),
      sampleSize: n,
      period,
      scope: "referee",
    }),
    makeStat({
      key: "ref_fouls",
      labelEn: "Fouls (avg / match)",
      value: fouls > 0 ? avgLabel(fouls / n) : null,
      sampleSize: fouls > 0 ? n : 0,
      period,
      scope: "referee",
    }),
  ];
  const notes: SeriNote[] = [
    makeNote({
      sourceEn: "{name}: {y} yellow avg across {n} past matches (descriptive only).",
      vars: {
        name: refereeName,
        y: avgLabel(yellow / n) ?? "—",
        n: String(n),
      },
      sampleSize: n,
      period,
      scope: "referee",
    }),
  ];
  return block("hakem", "Referee", stats, notes, n, period, "referee", updatedAt);
}

export function calcH2H(
  homeName: string,
  awayName: string,
  samples: readonly SeriMatchSample[],
  updatedAt: string | null,
): SeriCategoryBlock {
  const period: SeriPeriod = "h2h";
  const list = takeLastWindow(samples, 10);
  if (!list.length) {
    return block(
      "h2h",
      "Head-to-head",
      [],
      [],
      0,
      period,
      "h2h",
      updatedAt,
      "Data not available",
    );
  }
  // samples are from home team perspective vs this opponent
  const c = wdlCounts(list);
  let o25 = 0;
  let btts = 0;
  for (const s of list) {
    if (s.gf + s.ga > 2.5) o25 += 1;
    if (s.gf > 0 && s.ga > 0) btts += 1;
  }
  const homeVenue = list.filter((s) => s.venue === "home");
  const awayVenue = list.filter((s) => s.venue === "away");
  const hc = wdlCounts(homeVenue);
  const ac = wdlCounts(awayVenue);

  const stats: SeriStatValue[] = [
    makeStat({
      key: "h2h_wdl",
      labelEn: `H2H W-D-L (${homeName} view)`,
      value: `${c.w}-${c.d}-${c.l}`,
      sampleSize: c.n,
      period,
      scope: "h2h",
    }),
    makeStat({
      key: "h2h_goals",
      labelEn: "H2H goals for / against (avg)",
      value: `${avgLabel(c.gf / c.n)} / ${avgLabel(c.ga / c.n)}`,
      sampleSize: c.n,
      period,
      scope: "h2h",
    }),
    makeStat({
      key: "h2h_btts",
      labelEn: "H2H BTTS",
      value: pctLabel(rate(btts, c.n)),
      rate: rate(btts, c.n),
      sampleSize: c.n,
      period,
      scope: "h2h",
    }),
    makeStat({
      key: "h2h_o25",
      labelEn: "H2H over 2.5",
      value: pctLabel(rate(o25, c.n)),
      rate: rate(o25, c.n),
      sampleSize: c.n,
      period,
      scope: "h2h",
    }),
    makeStat({
      key: "h2h_home_split",
      labelEn: `${homeName} at home vs ${awayName}`,
      value: hc.n ? `${hc.w}-${hc.d}-${hc.l}` : null,
      sampleSize: hc.n,
      period,
      scope: "h2h",
      venue: "home",
    }),
    makeStat({
      key: "h2h_away_split",
      labelEn: `${homeName} away vs ${awayName}`,
      value: ac.n ? `${ac.w}-${ac.d}-${ac.l}` : null,
      sampleSize: ac.n,
      period,
      scope: "h2h",
      venue: "away",
    }),
  ];

  const notes: SeriNote[] = [
    makeNote({
      sourceEn:
        "Past H2H only ({n} meetings) — not a substitute for current form. Record {w}-{d}-{l}.",
      vars: {
        n: String(c.n),
        w: String(c.w),
        d: String(c.d),
        l: String(c.l),
      },
      sampleSize: c.n,
      period,
      scope: "h2h",
    }),
  ];

  return block("h2h", "Head-to-head", stats, notes, c.n, period, "h2h", updatedAt);
}

function takeLastWindow<T>(list: readonly T[], n: number): T[] {
  if (n <= 0 || list.length === 0) return [];
  return list.slice(Math.max(0, list.length - n));
}

export function buildTeamCategories(ctx: SideCtx): SeriCategoryBlock[] {
  return [
    calcGenelForm(ctx, 10),
    calcSaha(ctx, 10),
    calcIlkYari(ctx, 10),
    calcIkinciYari(ctx, 10),
    calcGolDakikalari(ctx, 10),
    calcSkorDagilimi(ctx, 10),
    calcKorner(ctx, 10),
    calcSut(ctx, 10),
    calcKart(ctx, 10),
    calcPenalti(ctx, 10),
    calcOyuncular(ctx),
  ];
}
