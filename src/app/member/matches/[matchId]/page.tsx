import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BetMarketCatalogPanel } from "@/components/bet-market-catalog-panel";
import { MatchDataPanel } from "@/components/match-data-panel";
import {
  MemberMatchDetailTabs,
  MemberMatchFavoriteButton,
  MemberMatchLiveScore,
  MemberMatchPrevNext,
} from "@/components/member-match-detail-panels";
import { MemberMatchMarkets } from "@/components/member-match-markets";
import { OddsResearchMatchSection } from "@/components/odds-research-match-section";
import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { translateUiText } from "@/i18n/dictionaries";
import { ACTIVE_SEASON_YEAR } from "@/config/season";
import { buildBetMarketCatalog } from "@/lib/bet-market-catalog";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import { buildMatchContextSummary } from "@/lib/match-context-summary";
import { DeepMatchComparePanel } from "@/components/deep-match-compare-panel";
import { FinishedMatchIntelPanel } from "@/components/finished-match-intel-panel";
import { TeamCompareCta } from "@/components/team-compare-cta";
import { TeamKnowledgePoolPanel } from "@/components/team-knowledge-pool-panel";
import { loadDeepMatchCompare } from "@/lib/deep-match-compare";
import { loadFinishedMatchIntel } from "@/lib/finished-match-intel";
import { buildMatchCompareSignals } from "@/lib/match-compare-signals";
import { loadMatchDataPanel } from "@/lib/match-data-panel";
import { loadMatchKnowledgePoolCompare } from "@/lib/team-knowledge-pool";
import {
  loadLeagueStandingsForMatch,
  loadMatchEvents,
  loadMatchLiveBoards,
} from "@/lib/match-live-board";
import { resolveMatchNeighbors } from "@/lib/member-match-nav";
import { probabilityTone } from "@/lib/probability-tone";
import { OuFeatureChecklistCard } from "@/components/ou-feature-checklist";
import { SeriMatchReportCard } from "@/components/seri-match-report";
import { SeriNotlarPanel } from "@/components/seri-notlar-panel";
import { TeamStreakFacts } from "@/components/team-streak-facts";
import { VaepInsightPanel } from "@/components/vaep-insight-panel";
import { buildMatchFormTip } from "@/lib/member-match-insight";
import { MEMBERSHIP_PLAN_LABELS } from "@/lib/membership-access";
import { loadMemberMatchPrediction } from "@/lib/member-match-prediction";
import { getPredictionLabel } from "@/lib/prediction-dashboard-shared";
import { prisma } from "@/lib/prisma";
import { loadSeriNotlarWithCache } from "@/lib/seri-notlar";
import { loadMatchSquadSignals } from "@/lib/squad-signals";
import { buildTeamStreakFacts, type StreakFact } from "@/lib/team-streak-facts-shared";
import { buildTeamSampleMaps } from "@/lib/team-streak-history";
import { labelGoalLineMarket } from "@/modules/match-context-engine";
import { buildOuChecklistFromPrediction } from "@/modules/ou-checklist";
import { memberVaepInsightForMatch } from "@/modules/socceraction-vaep/pipeline";
import { buildSeriReportFromPrediction } from "@/modules/seri-report";
import styles from "./member-match.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const TZ = "Europe/Istanbul";

function TeamLogo({
  src,
  name,
  size = 36,
}: {
  src: string | null;
  name: string;
  size?: number;
}) {
  const className = size <= 28 ? styles.logoSm : size >= 40 ? styles.logoLg : styles.logo;
  if (src) {
    return <Image className={className} src={src} alt="" width={size} height={size} />;
  }
  return (
    <span className={`${className} ${styles.logoFall}`} style={{ width: size, height: size }}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function IconTarget() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
function IconBars() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 19V10M12 19V5M19 19v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconShield() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9.2 12.2l1.8 1.8 3.8-3.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconFlag() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M6 21V4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 4h10l-2.2 3.5L16 11H6" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
function IconCal() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 3.5V7M16 3.5V7M3.5 10h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
function IconBall() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3v3.2M12 17.8V21M3 12h3.2M17.8 12H21M7.2 7.2l2.2 2.2M14.6 14.6l2.2 2.2M16.8 7.2l-2.2 2.2M9.4 14.6l-2.2 2.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
function IconBallSm() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3v3.2M12 17.8V21M3 12h3.2M17.8 12H21"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default async function MemberMatchDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ matchId: string }>;
  searchParams?: Promise<{
    from?: string;
    range?: string;
    market?: string;
    pMin?: string;
    odds?: string;
  }>;
}) {
  const matchId = Number((await params).matchId);
  if (!Number.isInteger(matchId)) notFound();
  const navQuery = searchParams ? await searchParams : {};

  // Auth + locale + prediction in parallel (was a sequential waterfall).
  const [user, locale, loaded] = await Promise.all([
    requireMember(),
    readAppLocale(),
    loadMemberMatchPrediction(matchId),
  ]);
  if (!loaded) notFound();
  const { prediction, hasPublishedPrediction } = loaded;

  const tr = (source: string) => translateUiText(source, locale);
  // Never invent markets for DB-only fixtures — keep odds locked until published.
  const showOdds = hasPublishedPrediction;

  const groups = buildBetMarketCatalog({
    matchId: prediction.matchId,
    homeTeam: prediction.homeTeam,
    awayTeam: prediction.awayTeam,
    homeProbability: prediction.homeProbability,
    drawProbability: prediction.drawProbability,
    awayProbability: prediction.awayProbability,
    expectedHomeGoals: prediction.expectedHomeGoals,
    expectedAwayGoals: prediction.expectedAwayGoals,
    confidenceScore: prediction.confidenceScore,
    knownMarkets: prediction.popularMarketsSummary,
    locale,
  });

  const primary = prediction.topPicks[0] ?? null;
  const pickTitle = primary
    ? `${tr(primary.market)} · ${tr(primary.selection)}`
    : getPredictionLabel(prediction);
  const pickSubtitle = prediction.homeTeam;
  const pickProbability = primary?.probability ?? prediction.predictedProbability;
  const confScore = Math.max(
    0,
    Math.min(
      100,
      primary?.pickScore ?? primary?.probability ?? prediction.confidenceScore ?? pickProbability,
    ),
  );

  const topPicks = (prediction.topPicks.length
    ? prediction.topPicks
    : [...groups]
        .flatMap((group) =>
          group.options.slice(0, 1).map((option) => ({
            market: group.title,
            selection: option.selection,
            probability: option.score,
            fairOdds: option.fairOdds,
            pickScore: option.score,
            reasons: [] as string[],
          })),
        )
        .sort((a, b) => b.pickScore - a.pickScore)
  ).slice(0, 3);

  const pickReasons = (primary?.reasons ?? [])
    .filter((line): line is string => typeof line === "string" && line.trim().length > 6)
    .slice(0, 3);

  const formTip = buildMatchFormTip(
    {
      homeTeam: prediction.homeTeam,
      awayTeam: prediction.awayTeam,
      homeRecentResults: prediction.homeRecentResults,
      awayRecentResults: prediction.awayRecentResults,
      homeVenueResults: prediction.homeVenueResults,
      awayVenueResults: prediction.awayVenueResults,
      homeRecentGd: prediction.homeRecentGd,
      awayRecentGd: prediction.awayRecentGd,
      homeVenueGd: prediction.homeVenueGd,
      awayVenueGd: prediction.awayVenueGd,
    },
    tr,
  );

  const existingStreakFacts =
    ((prediction.streakFacts as StreakFact[] | undefined) ?? []).length > 0;

  const matchMetaPromise = prisma.match.findUnique({
    where: { id: matchId },
    select: { seasonId: true, kickoffAt: true, homeTeamId: true, awayTeamId: true },
  });

  const [
    league,
    matchMeta,
    streakRebuild,
    matchContext,
    liveBoardMap,
    events,
    standings,
    h2h,
    squadSignals,
    compareSignals,
    deepCompare,
    matchDataPanel,
    seriNotlarLoad,
    matchNeighbors,
    finishedIntel,
    knowledgeCompare,
  ] = await Promise.all([
    prisma.league.findFirst({
      where: { name: prediction.leagueName },
      select: { logoUrl: true },
    }),
    matchMetaPromise,
    !existingStreakFacts && prediction.homeTeamId && prediction.awayTeamId
      ? buildTeamSampleMaps(ACTIVE_SEASON_YEAR, new Date(prediction.kickoffAt))
          .then((samples) =>
            buildTeamStreakFacts({
              homeTeam: prediction.homeTeam,
              awayTeam: prediction.awayTeam,
              homeTeamId: prediction.homeTeamId as number,
              awayTeamId: prediction.awayTeamId as number,
              homeSamples: samples.byTeam.get(prediction.homeTeamId as number) ?? [],
              awaySamples: samples.byTeam.get(prediction.awayTeamId as number) ?? [],
              maxFacts: 3,
            }),
          )
          .catch(() => null)
      : Promise.resolve(null),
    buildMatchContextSummary(matchId).catch(() => null),
    loadMatchLiveBoards([matchId]),
    loadMatchEvents(matchId),
    loadLeagueStandingsForMatch(matchId),
    prediction.homeTeamId && prediction.awayTeamId
      ? prisma.match.findMany({
          where: {
            status: "FINISHED",
            homeScore: { not: null },
            OR: [
              { homeTeamId: prediction.homeTeamId, awayTeamId: prediction.awayTeamId },
              { homeTeamId: prediction.awayTeamId, awayTeamId: prediction.homeTeamId },
            ],
          },
          orderBy: { kickoffAt: "desc" },
          take: 5,
          select: {
            kickoffAt: true,
            homeScore: true,
            awayScore: true,
            homeTeam: { select: { name: true, logoUrl: true } },
            awayTeam: { select: { name: true, logoUrl: true } },
          },
        })
      : Promise.resolve([]),
    prediction.homeTeamId && prediction.awayTeamId
      ? loadMatchSquadSignals({
          homeTeamId: prediction.homeTeamId,
          awayTeamId: prediction.awayTeamId,
          homeTeamName: prediction.homeTeam,
          awayTeamName: prediction.awayTeam,
        }).catch(() => null)
      : Promise.resolve(null),
    matchMetaPromise
      .then((meta) =>
        prediction.homeTeamId && prediction.awayTeamId && meta?.seasonId
          ? buildMatchCompareSignals({
              homeTeamId: prediction.homeTeamId,
              awayTeamId: prediction.awayTeamId,
              homeTeamName: prediction.homeTeam,
              awayTeamName: prediction.awayTeam,
              seasonId: meta.seasonId,
              before: meta.kickoffAt ?? new Date(prediction.kickoffAt),
              t: tr,
            }).catch(() => null)
          : null,
      )
      .catch(() => null),
    prediction.homeTeamId && prediction.awayTeamId
      ? loadDeepMatchCompare({
          homeTeamId: prediction.homeTeamId,
          awayTeamId: prediction.awayTeamId,
          homeTeamName: prediction.homeTeam,
          awayTeamName: prediction.awayTeam,
          homeLogoUrl: prediction.homeTeamLogo,
          awayLogoUrl: prediction.awayTeamLogo,
        }).catch(() => null)
      : Promise.resolve(null),
    loadMatchDataPanel(matchId, { locale }).catch(() => null),
    loadSeriNotlarWithCache(matchId).catch(() => ({ report: null, fromCache: false })),
    resolveMatchNeighbors(matchId, navQuery).catch(() => ({
      source: "member" as const,
      prevId: null,
      nextId: null,
      keepQuery: "",
    })),
    loadFinishedMatchIntel(matchId).catch(() => null),
    prediction.homeTeamId && prediction.awayTeamId
      ? loadMatchKnowledgePoolCompare({
          matchId,
          homeTeamId: prediction.homeTeamId,
          awayTeamId: prediction.awayTeamId,
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  let streakFacts: StreakFact[] =
    (prediction.streakFacts as StreakFact[] | undefined) ?? [];
  let streakFactsUpdatedAt = prediction.streakFactsUpdatedAt ?? null;
  let streakFactsInsufficient = Boolean(prediction.streakFactsInsufficient);
  if (!streakFacts.length && streakRebuild) {
    streakFacts = streakRebuild.facts;
    streakFactsUpdatedAt = streakRebuild.updatedAt;
    streakFactsInsufficient = streakRebuild.insufficient;
  }

  const seriReport = buildSeriReportFromPrediction({
    prediction,
    hasPublishedPrediction,
    streakFacts,
    t: tr,
  });
  const seriNotlarReport = seriNotlarLoad.report;
  const seriNotlarFromCache = seriNotlarLoad.fromCache;
  const liveBoard = liveBoardMap[matchId] ?? null;
  const ouChecklist = showOdds
    ? buildOuChecklistFromPrediction({
        prediction,
        lineMarkets: matchContext?.goalLines ?? null,
        catalogGroups: groups,
        homeForm: matchContext?.homeForm ?? null,
        awayForm: matchContext?.awayForm ?? null,
      })
    : null;
  // Live matches: unavailable gate only — no invented VAEP/xT without offline events.
  const vaepInsight = memberVaepInsightForMatch({});
  const finalHomeScore =
    liveBoard?.status === "FINISHED" && liveBoard.homeScore != null ? liveBoard.homeScore : null;
  const finalAwayScore =
    liveBoard?.status === "FINISHED" && liveBoard.awayScore != null ? liveBoard.awayScore : null;
  const isFinished = finalHomeScore != null && finalAwayScore != null;
  const winnerName = isFinished
    ? finalHomeScore > finalAwayScore
      ? prediction.homeTeam
      : finalAwayScore > finalHomeScore
        ? prediction.awayTeam
        : null
    : null;
  const finalScoreLabel = isFinished ? `${finalHomeScore} – ${finalAwayScore}` : null;

  const kickoffLabel = new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(prediction.kickoffAt));

  const h2hDateFmt = new Intl.DateTimeFormat("tr-TR", {
    timeZone: TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const detailTabs = [
    { id: "summary", label: tr("Summary") },
    { id: "data", label: tr("Match data") },
    { id: "prediction", label: tr("Prediction") },
    { id: "stats", label: tr("Statistics") },
    { id: "seri", label: tr("Series notes") },
    { id: "h2h", label: tr("H2H") },
    ...(standings.length ? [{ id: "table", label: tr("Standings") }] : []),
    { id: "odds", label: tr("Odds") },
    ...(events.length ? [{ id: "events", label: tr("Events") }] : []),
  ];

  const goalLine25 = matchContext?.goalLines?.find((line) => line.line === 2.5) ?? null;
  const goalTendencyBadge = goalLine25
    ? (() => {
        const overPct = Math.round(goalLine25.overProb * 100);
        const lean =
          goalLine25.overProb < 0.48
            ? ` → ${tr("Lean under 2.5")}`
            : goalLine25.overProb > 0.55
              ? ` → ${tr("Lean over 2.5")}`
              : "";
        return `${tr("Goal tendency")} · 2.5 · ${overPct}% ${tr("Over")}${lean}`;
      })()
    : null;
  const eloSpread =
    matchContext?.homeElo != null && matchContext.awayElo != null
      ? Math.abs(matchContext.homeElo - matchContext.awayElo)
      : null;
  const eloFavouriteLabel =
    matchContext?.homeElo != null && matchContext.awayElo != null
      ? eloSpread != null && eloSpread < 40
        ? tr("Even matchup")
        : matchContext.homeElo > matchContext.awayElo
          ? tr("Home favourite")
          : tr("Away favourite")
      : null;

  return (
    <main className={`${member.shell} member-plan-${user.plan.toLowerCase()}`}>
      <MemberPortalHeader plan={user.plan} active="home" memberName={user.name} />
      <div className={`${member.page} ${styles.page}`}>
        <header className={styles.matchHead} data-finished={isFinished ? "true" : "false"}>
          <div className={styles.headTop}>
            <p className={styles.brandMark} data-no-translate>
              WINIQ · MAÇ
            </p>
            <div className={styles.headAside}>
              <TeamCompareCta matchId={matchId} size="sm" />
              <MemberMatchFavoriteButton matchId={matchId} />
              <span className={styles.planPill}>{MEMBERSHIP_PLAN_LABELS[user.plan]}</span>
              <Link className={styles.back} href="/member">
                ← {tr("All predictions")}
              </Link>
              <MemberMatchPrevNext
                prevId={matchNeighbors.prevId}
                nextId={matchNeighbors.nextId}
                keepQuery={matchNeighbors.keepQuery}
              />
            </div>
          </div>

          {isFinished ? (
            <>
              <p className={styles.finishedMeta}>
                {prediction.leagueName}
                {ACTIVE_SEASON_YEAR ? ` · ${ACTIVE_SEASON_YEAR}` : ""}
                {" · "}
                {kickoffLabel}
              </p>
              <p className={styles.finishedStatus}>{tr("Match completed")}</p>
              <div className={`${styles.matchup} ${styles.matchupFinished}`}>
                <div className={`${styles.team} ${styles.teamHome}`}>
                  <TeamLogo src={prediction.homeTeamLogo} name={prediction.homeTeam} size={40} />
                  {prediction.homeTeamId ? (
                    <Link href={`/member/teams/${prediction.homeTeamId}`}>
                      <strong>{prediction.homeTeam}</strong>
                    </Link>
                  ) : (
                    <strong>{prediction.homeTeam}</strong>
                  )}
                </div>
                <strong className={styles.finalScore} aria-label={tr("Final score")}>
                  {finalScoreLabel}
                </strong>
                <div className={`${styles.team} ${styles.teamAway}`}>
                  {prediction.awayTeamId ? (
                    <Link href={`/member/teams/${prediction.awayTeamId}`}>
                      <strong>{prediction.awayTeam}</strong>
                    </Link>
                  ) : (
                    <strong>{prediction.awayTeam}</strong>
                  )}
                  <TeamLogo src={prediction.awayTeamLogo} name={prediction.awayTeam} size={40} />
                </div>
              </div>
              {winnerName ? (
                <p className={styles.winnerBanner}>
                  {tr("Winner")}: {winnerName}
                </p>
              ) : (
                <p className={styles.winnerBanner} data-draw="true">
                  {tr("Draw")}
                </p>
              )}
              <div className={styles.finalStrip} role="status">
                <div>
                  <strong>{tr("Match result is final")}</strong>
                  <span>{tr("Probabilities shown are based on pre-match models.")}</span>
                </div>
                <div>
                  <strong>{tr("Actual result (final)")}</strong>
                  <span className={styles.finalStripScore}>
                    {prediction.homeTeam} {finalScoreLabel} {prediction.awayTeam}
                  </span>
                </div>
                <div>
                  <strong>{tr("Model predictions")}</strong>
                  <span>{tr("Pre-match probabilities compared with the final score.")}</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className={styles.vsCard}>
                <div className={styles.matchup}>
                  <div className={`${styles.team} ${styles.teamHome}`}>
                    <TeamLogo src={prediction.homeTeamLogo} name={prediction.homeTeam} size={40} />
                    {prediction.homeTeamId ? (
                      <Link href={`/member/teams/${prediction.homeTeamId}`}>
                        <strong>{prediction.homeTeam}</strong>
                      </Link>
                    ) : (
                      <strong>{prediction.homeTeam}</strong>
                    )}
                  </div>
                  <span className={styles.vsLine} aria-hidden />
                  <MemberMatchLiveScore board={liveBoard} locale={locale} />
                  {!liveBoard ||
                  (liveBoard.homeScore == null &&
                    liveBoard.status !== "LIVE" &&
                    liveBoard.status !== "FINISHED") ? (
                    <span className={styles.vs}>vs</span>
                  ) : null}
                  <span className={styles.vsLine} aria-hidden />
                  <div className={`${styles.team} ${styles.teamAway}`}>
                    {prediction.awayTeamId ? (
                      <Link href={`/member/teams/${prediction.awayTeamId}`}>
                        <strong>{prediction.awayTeam}</strong>
                      </Link>
                    ) : (
                      <strong>{prediction.awayTeam}</strong>
                    )}
                    <TeamLogo src={prediction.awayTeamLogo} name={prediction.awayTeam} size={40} />
                  </div>
                </div>

                <div className={styles.metaRow}>
                  <div className={styles.leagueRow}>
                    {league?.logoUrl ? (
                      <Image
                        className={styles.leagueLogo}
                        src={league.logoUrl}
                        alt=""
                        width={16}
                        height={16}
                      />
                    ) : null}
                    <span>
                      {prediction.leagueName}
                      {ACTIVE_SEASON_YEAR ? ` · ${ACTIVE_SEASON_YEAR}` : ""}
                    </span>
                  </div>
                  <span className={styles.metaSep} aria-hidden>
                    |
                  </span>
                  <div className={styles.kick}>
                    <span>{kickoffLabel}</span>
                  </div>
                </div>
              </div>

              {matchContext ? (
                <section className={styles.infoSection} aria-labelledby="match-info-heading">
                  <h2 id="match-info-heading" className={styles.infoHeading}>
                    {tr("Match info")}
                  </h2>
                  <div className={styles.badgeRow}>
                    <span className={styles.infoBadge}>
                      {matchContext.predictionMode === "lineup_known_prediction"
                        ? tr("Lineup-known mode")
                        : tr("Early prediction mode")}
                    </span>
                    {matchContext.venue.isNeutral ? (
                      <span className={styles.infoBadge}>{tr("Neutral venue")}</span>
                    ) : matchContext.venue.homeAdvantageFactor > 0 ? (
                      <span className={styles.infoBadge}>{tr("Home advantage")}</span>
                    ) : null}
                    {matchContext.homeElo != null &&
                    matchContext.awayElo != null &&
                    eloFavouriteLabel ? (
                      <span className={styles.infoBadge}>
                        {tr("Elo favourite")} · {Math.round(matchContext.homeElo)}–
                        {Math.round(matchContext.awayElo)} · {eloFavouriteLabel}
                      </span>
                    ) : null}
                    {goalTendencyBadge ? (
                      <span className={styles.infoBadge}>{goalTendencyBadge}</span>
                    ) : null}
                    {matchContext.monteCarloCheck?.withinTolerance ? (
                      <span className={styles.infoBadge}>{tr("Model aligned")}</span>
                    ) : null}
                  </div>
                </section>
              ) : null}
            </>
          )}
        </header>

        <MemberMatchDetailTabs tabs={detailTabs}>
          <div data-tab="summary" className={styles.tabStack}>
            {showOdds ? (
              <MemberMatchMarkets
                groups={groups}
                finalHomeScore={finalHomeScore}
                finalAwayScore={finalAwayScore}
              />
            ) : null}
            {ouChecklist ? (
              <OuFeatureChecklistCard
                report={ouChecklist}
                locale="tr"
                title={tr("Goal line comparison")}
                disclaimer={tr(
                  "Model + Neon inputs only. Shortlist lists eligible lines — not betting advice.",
                )}
              />
            ) : null}
            <section className={styles.metricGrid}>
              <article className={styles.metricCard}>
                <div className={styles.metricHead}>
                  <IconTarget />
                  {tr("Main prediction")}
                </div>
                <div className={styles.pickBox}>
                  <h1 className={styles.pickTitle}>{pickTitle}</h1>
                  <p className={styles.pickSub}>{pickSubtitle}</p>
                  {pickReasons.length ? (
                    <ul className={styles.reasonList}>
                      {pickReasons.map((line) => (
                        <li key={line}>{tr(line)}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </article>

              <article className={styles.metricCard}>
                <div className={`${styles.metricHead} ${styles.metricHeadGreen}`}>
                  <IconShield />
                  {tr("Confidence")}
                </div>
                {showOdds ? (
                  <>
                    <div className={styles.confBadge}>%{confScore.toFixed(0)}</div>
                    <p className={styles.metricFoot}>{tr("Model confidence for this pick")}</p>
                  </>
                ) : (
                  <p className={styles.lockHint}>
                    {tr("Upgrade plan to see probabilities and confidence.")}
                  </p>
                )}
              </article>

              <article className={styles.metricCard}>
                <div className={styles.metricHead}>
                  <IconBars />
                  {tr("Match probabilities")}
                </div>
                {showOdds ? (
                  <>
                    <div className={styles.probSplit}>
                      <div className={`${styles.probCell} ${styles.probHome}`}>
                        <span>{tr("Home short")}</span>
                        <strong>%{prediction.homeProbability.toFixed(0)}</strong>
                      </div>
                      <div className={styles.probCell}>
                        <span>{tr("Draw")}</span>
                        <strong>%{prediction.drawProbability.toFixed(0)}</strong>
                      </div>
                      <div className={styles.probCell}>
                        <span>{tr("Away")}</span>
                        <strong>%{prediction.awayProbability.toFixed(0)}</strong>
                      </div>
                    </div>
                    <p className={styles.metricFoot}>{tr("Probability summary")}</p>
                  </>
                ) : (
                  <p className={styles.lockHint}>{tr("Upgrade plan to see match probabilities.")}</p>
                )}
              </article>
            </section>
            <SeriMatchReportCard
              report={seriReport}
              title={tr("Seri notes • match report")}
              disclaimer={tr(
                "Short skeleton from model / Neon facts only — not LLM prose or a guarantee.",
              )}
            />
            {streakFacts.length || streakFactsInsufficient ? (
              <TeamStreakFacts
                facts={streakFacts}
                insufficient={streakFactsInsufficient && !streakFacts.length}
                updatedAt={streakFactsUpdatedAt}
                locale={locale}
                t={tr}
              />
            ) : formTip ? (
              <aside className={styles.formStrip} aria-label={tr("Recent form")}>
                <span className={styles.formIcon}>
                  <IconFlag />
                </span>
                <p className={styles.formText}>{formTip}</p>
              </aside>
            ) : null}
            {compareSignals ? (
              <aside className={styles.compareStrip} aria-label={tr("Team comparison")}>
                <div className={styles.compareGrid}>
                  {[compareSignals.home, compareSignals.away].map((side) => (
                    <div className={styles.compareSide} key={side.teamId}>
                      <strong className={styles.compareTeam}>{side.teamName}</strong>
                      <span className={styles.compareMeta}>
                        {side.rank != null
                          ? `${tr("Rank")} #${side.rank}`
                          : tr("Rank unavailable")}
                        {side.points != null ? ` · ${side.points} ${tr("pts")}` : ""}
                      </span>
                      <span className={styles.compareMeta}>
                        {side.xg
                          ? `G ${side.xg.avgGoals.toFixed(2)} · xG ${side.xg.avgXg.toFixed(2)} · Δ ${
                              side.xg.goalsMinusXg >= 0 ? "+" : ""
                            }${side.xg.goalsMinusXg.toFixed(2)}`
                          : tr("xG sample limited")}
                      </span>
                      <span className={styles.compareMeta}>
                        {side.ppmAfterTrail != null
                          ? `${tr("After trail")}: ${side.ppmAfterTrail.toFixed(2)} ${tr("pts")}`
                          : tr("Trail sample limited")}
                        {" · "}
                        {side.ppmAfterLead != null
                          ? `${tr("After lead")}: ${side.ppmAfterLead.toFixed(2)} ${tr("pts")}`
                          : tr("Lead sample limited")}
                      </span>
                    </div>
                  ))}
                </div>
                {compareSignals.tips.length ? (
                  <ul className={styles.compareTips}>
                    {compareSignals.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                ) : null}
              </aside>
            ) : null}
            {deepCompare?.active ? (
              <DeepMatchComparePanel compare={deepCompare} tr={tr} />
            ) : null}
            {!hasPublishedPrediction ? (
              <aside className={styles.formStrip} aria-label={tr("Published model prediction is not available for this fixture yet.")}>
                <span className={styles.formIcon}>
                  <IconFlag />
                </span>
                <p className={styles.formText}>
                  {tr(
                    "Match context is available; published picks will appear when the model covers this fixture.",
                  )}
                </p>
              </aside>
            ) : null}
            {squadSignals &&
            (squadSignals.home?.coachName ||
              squadSignals.away?.coachName ||
              squadSignals.tips.length) ? (
              <aside className={styles.squadStrip} aria-label={tr("Squad signals")}>
                <div className={styles.squadGrid}>
                  {[squadSignals.home, squadSignals.away].map((side) =>
                    side?.coachName ? (
                      <div className={styles.squadSide} key={side.teamId}>
                        <span className={styles.squadLabel}>{tr("Coach")}</span>
                        <strong className={styles.squadCoach}>
                          {side.teamName}: {side.coachName}
                          {side.isNewCoach ? (
                            <span className={styles.squadBadge}>{tr("New tenure")}</span>
                          ) : null}
                        </strong>
                        {side.recentIns[0] ? (
                          <span className={styles.squadMeta}>
                            {tr("In")}:{" "}
                            {side.recentIns[0].playerId ? (
                              <Link href={`/member/players/${side.recentIns[0].playerId}`}>
                                {side.recentIns[0].playerName}
                              </Link>
                            ) : (
                              side.recentIns[0].playerName
                            )}
                            {side.recentIns.length > 1
                              ? ` +${side.recentIns.length - 1}`
                              : ""}
                          </span>
                        ) : null}
                        {side.recentOuts[0] ? (
                          <span className={styles.squadMeta}>
                            {tr("Out")}:{" "}
                            {side.recentOuts[0].playerId ? (
                              <Link href={`/member/players/${side.recentOuts[0].playerId}`}>
                                {side.recentOuts[0].playerName}
                              </Link>
                            ) : (
                              side.recentOuts[0].playerName
                            )}
                            {side.recentOuts.length > 1
                              ? ` +${side.recentOuts.length - 1}`
                              : ""}
                          </span>
                        ) : null}
                      </div>
                    ) : null,
                  )}
                </div>
                {squadSignals.tips.length ? (
                  <ul className={styles.squadTips}>
                    {squadSignals.tips.map((tip) => {
                      let line = tr(tip.source);
                      for (const [key, value] of Object.entries(tip.values)) {
                        line = line.replaceAll(`{${key}}`, value);
                      }
                      return <li key={`${tip.source}-${tip.values.team}`}>{line}</li>;
                    })}
                  </ul>
                ) : null}
              </aside>
            ) : null}
          </div>

          <div data-tab="data" className={styles.tabStack}>
            {matchDataPanel ? (
              <MatchDataPanel
                panel={matchDataPanel}
                prediction={hasPublishedPrediction ? prediction : null}
                matchContext={matchContext}
                compareSignals={compareSignals}
                homeRecent={prediction.homeRecentResults ?? []}
                awayRecent={prediction.awayRecentResults ?? []}
                showProbabilities={showOdds}
                isFinished={isFinished}
                tr={tr}
                locale={locale}
              />
            ) : (
              <p className={styles.emptyPad}>{tr("Data not available")}</p>
            )}
          </div>

          <div data-tab="prediction" className={styles.tabStack}>
            <article className={styles.recCard}>
              <div className={styles.recHead}>
                <span className={styles.recHeadIcon}>
                  <IconBall />
                </span>
                <span className={styles.recHeadDivider} aria-hidden />
                <div>
                  <span className={styles.recBadge}>{tr("RECOMMENDED PICKS")}</span>
                  <h2 className={styles.recTitle}>{tr("Top 3 for this match")}</h2>
                  <p className={styles.recSub}>
                    {tr("Full catalog is below; start with the clear picks.")}
                  </p>
                </div>
              </div>
              <ol className={styles.recList}>
                {topPicks.map((pick, index) => {
                  const odds =
                    "fairOdds" in pick && typeof pick.fairOdds === "number" && pick.fairOdds > 0
                      ? pick.fairOdds
                      : null;
                  const market =
                    "market" in pick && typeof pick.market === "string" ? pick.market : "";
                  const selection =
                    "selection" in pick && typeof pick.selection === "string" ? pick.selection : "";
                  const pctRaw =
                    "probability" in pick && typeof pick.probability === "number"
                      ? pick.probability
                      : "pickScore" in pick && typeof pick.pickScore === "number"
                        ? pick.pickScore
                        : prediction.confidenceScore;
                  const pct = Math.max(0, Math.min(100, pctRaw));
                  return (
                    <li className={styles.recItem} key={`${market}-${selection}-${index}`}>
                      <span className={styles.recRank}>#{index + 1}</span>
                      <div className={styles.recPick}>
                        <span className={styles.recMarket}>
                          <IconBallSm />
                          {tr(market)}
                        </span>
                        <strong>{tr(selection)}</strong>
                      </div>
                      {showOdds ? (
                        <>
                          <div className={styles.recConf} data-tone={probabilityTone(pct)}>
                            <span>
                              {tr("Model probability")} <b>%{pct.toFixed(0)}</b>
                            </span>
                            <span className={styles.recConfBar} aria-hidden>
                              <i style={{ width: `${Math.max(4, pct)}%` }} />
                            </span>
                          </div>
                          {odds != null ? (
                            <span className={styles.recOdds}>
                              {tr("odds")} <b>{odds.toFixed(2)}</b>
                            </span>
                          ) : (
                            <span className={styles.recOddsMuted}>—</span>
                          )}
                        </>
                      ) : (
                        <p className={styles.lockHint}>
                          {tr("Upgrade plan to see probabilities and confidence.")}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </article>
          </div>

          <div data-tab="stats" className={styles.tabStack}>
            {finishedIntel ? (
              <FinishedMatchIntelPanel intel={finishedIntel} t={tr} />
            ) : null}
            {knowledgeCompare ? (
              <div className={styles.tabStack}>
                <TeamKnowledgePoolPanel
                  pool={knowledgeCompare.home}
                  t={tr}
                  compact
                />
                <TeamKnowledgePoolPanel
                  pool={knowledgeCompare.away}
                  t={tr}
                  compact
                />
              </div>
            ) : null}
            <SeriMatchReportCard
              report={seriReport}
              title={tr("Seri notes • match report")}
              disclaimer={tr(
                "Short skeleton from model / Neon facts only — not LLM prose or a guarantee.",
              )}
            />
            <VaepInsightPanel insight={vaepInsight} locale="tr" />
            {streakFacts.length || streakFactsInsufficient ? (
              <TeamStreakFacts
                facts={streakFacts}
                insufficient={streakFactsInsufficient && !streakFacts.length}
                updatedAt={streakFactsUpdatedAt}
                locale={locale}
                t={tr}
              />
            ) : formTip ? (
              <aside className={styles.formStrip} aria-label={tr("Recent form")}>
                <span className={styles.formIcon}>
                  <IconFlag />
                </span>
                <p className={styles.formText}>{formTip}</p>
              </aside>
            ) : (
              <p className={styles.emptyPad}>{tr("No form data for this match.")}</p>
            )}
            {compareSignals ? (
              <aside className={styles.compareStrip} aria-label={tr("Team comparison")}>
                <div className={styles.compareGrid}>
                  {[compareSignals.home, compareSignals.away].map((side) => (
                    <div className={styles.compareSide} key={`stats-${side.teamId}`}>
                      <strong className={styles.compareTeam}>{side.teamName}</strong>
                      <span className={styles.compareMeta}>
                        {side.xg
                          ? `G ${side.xg.avgGoals.toFixed(2)} · xG ${side.xg.avgXg.toFixed(2)} · Δ ${
                              side.xg.goalsMinusXg >= 0 ? "+" : ""
                            }${side.xg.goalsMinusXg.toFixed(2)}`
                          : tr("xG sample limited")}
                      </span>
                      <span className={styles.compareMeta}>
                        {side.ppmAfterTrail != null
                          ? `${tr("After trail")}: ${side.ppmAfterTrail.toFixed(2)}`
                          : tr("Trail sample limited")}
                        {" · "}
                        {side.ppmAfterLead != null
                          ? `${tr("After lead")}: ${side.ppmAfterLead.toFixed(2)}`
                          : tr("Lead sample limited")}
                      </span>
                    </div>
                  ))}
                </div>
                {compareSignals.tips.length ? (
                  <ul className={styles.compareTips}>
                    {compareSignals.tips.map((tip) => (
                      <li key={`stats-tip-${tip}`}>{tip}</li>
                    ))}
                  </ul>
                ) : null}
              </aside>
            ) : null}
            {matchContext?.homeElo != null && matchContext.awayElo != null ? (
              <p className={styles.emptyPad}>
                Elo {Math.round(matchContext.homeElo)}–{Math.round(matchContext.awayElo)}
              </p>
            ) : null}
          </div>

          <div data-tab="seri" className={styles.tabStack}>
            {seriNotlarReport ? (
              <SeriNotlarPanel
                report={seriNotlarReport}
                fromCache={seriNotlarFromCache}
                homeLogoUrl={prediction.homeTeamLogo}
                awayLogoUrl={prediction.awayTeamLogo}
                kickoffAt={
                  prediction.kickoffAt instanceof Date
                    ? prediction.kickoffAt.toISOString()
                    : String(prediction.kickoffAt)
                }
              />
            ) : (
              <p className={styles.emptyPad}>{tr("Data not available")}</p>
            )}
          </div>

          <div data-tab="h2h" className={styles.tabStack}>
            <article className={styles.h2hCard}>
              <div className={styles.h2hHead}>
                <span className={styles.h2hIcon}>
                  <IconBall />
                </span>
                <div>
                  <h2 className={styles.h2hTitle}>{tr("Recent meetings (H2H)")}</h2>
                  <span className={styles.h2hUnderline} aria-hidden />
                </div>
              </div>
              {h2h.length ? (
                <ul className={styles.h2hList}>
                  {h2h.map((match, index) => (
                    <li
                      className={styles.h2hRow}
                      key={`${match.kickoffAt.toISOString()}-${index}`}
                    >
                      <div className={styles.h2hDate}>
                        <IconCal />
                        <span>{h2hDateFmt.format(match.kickoffAt)}</span>
                      </div>
                      <div className={styles.h2hFixture}>
                        <div className={styles.h2hTeamHome}>
                          <TeamLogo
                            src={match.homeTeam.logoUrl}
                            name={match.homeTeam.name}
                            size={28}
                          />
                          <strong>{match.homeTeam.name}</strong>
                        </div>
                        <span className={styles.score}>
                          {match.homeScore}–{match.awayScore}
                        </span>
                        <div className={styles.h2hTeamAway}>
                          <strong>{match.awayTeam.name}</strong>
                          <TeamLogo
                            src={match.awayTeam.logoUrl}
                            name={match.awayTeam.name}
                            size={28}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.emptyPad}>{tr("No head-to-head results yet.")}</p>
              )}
            </article>
          </div>

          {standings.length ? (
            <div data-tab="table" className={styles.tabStack}>
              <div className={styles.tableWrap}>
                <table className={styles.standingsTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{tr("Team")}</th>
                      <th>O</th>
                      <th>P</th>
                      <th>Averaj</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((row) => (
                      <tr
                        key={row.teamId}
                        data-focus={
                          row.teamId === prediction.homeTeamId ||
                          row.teamId === prediction.awayTeamId
                            ? "true"
                            : undefined
                        }
                      >
                        <td>{row.rank}</td>
                        <td>
                          <span className={styles.standingTeam}>
                            {row.teamLogo ? (
                              <Image src={row.teamLogo} alt="" width={18} height={18} />
                            ) : null}
                            {row.teamName}
                          </span>
                        </td>
                        <td>{row.played}</td>
                        <td>{row.points}</td>
                        <td>{row.goalDiff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div data-tab="odds" className={styles.tabStack}>
            {showOdds ? (
              <p className={styles.marketsJump}>
                {tr("Model markets with fair odds are on the Summary tab.")}{" "}
                <a href="#match-prediction-markets">
                  {tr("Open match prediction markets")}
                </a>
              </p>
            ) : null}
            {ouChecklist ? (
              <OuFeatureChecklistCard
                report={ouChecklist}
                locale="tr"
                title={tr("Goal line comparison")}
                disclaimer={tr(
                  "Model + Neon inputs only. Shortlist lists eligible lines — not betting advice.",
                )}
              />
            ) : null}
            <OddsResearchMatchSection matchId={matchId} />
            <section className={styles.catalogWrap} aria-label={tr("Show all markets")}>
              <header className={styles.catalogHead}>
                <h3>{tr("Show all markets")}</h3>
              </header>
              <BetMarketCatalogPanel
                groups={groups}
                locale={locale}
                accessPlan={user.plan}
                showBestOpportunities={false}
              />
            </section>
          </div>

          {events.length ? (
            <div data-tab="events" className={styles.tabStack}>
              <ol className={styles.eventList}>
                {events.map((event, index) => (
                  <li key={`${event.elapsed}-${event.type}-${index}`} className={styles.eventRow}>
                    <span className={styles.eventMin}>
                      {event.elapsed}
                      {event.extra != null ? `+${event.extra}` : ""}&apos;
                    </span>
                    <strong>{event.type}</strong>
                    <span>
                      {[event.playerName, event.detail, event.assistName]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </MemberMatchDetailTabs>

        <section className={styles.notice}>
          {tr("WINIQ provides analysis only. There is no guarantee of profit.")}
        </section>
      </div>
    </main>
  );
}
