import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EuropeCupBadges } from "@/components/europe-cup-badges";
import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { MemberWeekFixtures, type WeekFixtureRow } from "@/components/member-week-fixtures";
import { MemberRecentResults } from "@/components/member-recent-results";
import { PlayerCardIdentity } from "@/components/player-card-identity";
import { ProfessionalLeagueTabs } from "@/components/professional-league-tabs";
import { ACTIVE_SEASON_YEAR } from "@/config/season";
import {
  ACTIVE_COMPETITIONS,
  DEFAULT_COMPETITION_API_ID,
  sortLeaguesByCompetitionPriority,
} from "@/config/competitions";
import { requireMember } from "@/lib/auth-session";
import { loadEuropeCupContext } from "@/lib/europe-cup-context";
import { resolveMatchWeatherBatch } from "@/lib/match-weather";
import { prisma } from "@/lib/prisma";
import { translateUiText } from "@/i18n/dictionaries";
import { readAppLocale } from "@/lib/app-locale-server";
import { buildMatchFormTip } from "@/lib/member-match-insight";
import { buildRefereeProfileMap } from "@/lib/referee-profile";
import { hasHotSupport } from "@/lib/team-display";
import { loadDashboardPredictionSnapshot } from "@/lib/prediction-dashboard-snapshot";
import { syncMissingFixtureReferees } from "@/lib/sync-fixture-referees";
import { syncRefereeMatchStatistics } from "@/lib/sync-referee-match-statistics";

import styles from "./professional.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type View = "fixtures" | "players" | "scorers" | "standings";
const validViews = new Set<View>(["fixtures", "players", "scorers", "standings"]);
const formatDate = (date: Date) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
type FormResult = "W" | "D" | "L";
const positionName = (value:string) => ({GOALKEEPER:"Kaleci",DEFENDER:"Defans",MIDFIELDER:"Orta saha",FORWARD:"Forvet",UNKNOWN:"Belirsiz"}[value] ?? "Tümü");

export default async function ProfessionalDataPage({ searchParams }: { searchParams: Promise<{ view?: string; league?: string; team?: string; position?: string; q?: string; week?: string; stage?: string; table?: string }> }) {
  const user = await requireMember();
  const locale = await readAppLocale();
  const params = await searchParams;
  const requested = params.view as View | undefined;
  const view: View = requested && validViews.has(requested) ? requested : "fixtures";
  const leagueParam = params.league;
  const explicitAllLeagues = leagueParam === "0";
  const requestedLeagueId = Number(leagueParam);
  const hasSpecificLeague = Number.isFinite(requestedLeagueId) && requestedLeagueId > 0;
  let leagueFilter = 0;
  if (explicitAllLeagues) {
    leagueFilter = 0;
  } else if (hasSpecificLeague) {
    leagueFilter = requestedLeagueId;
  } else {
    const defaultLeague = await prisma.league.findFirst({
      where: {
        apiId: DEFAULT_COMPETITION_API_ID,
        seasons: { some: { year: ACTIVE_SEASON_YEAR } },
      },
      select: { id: true },
    });
    leagueFilter = defaultLeague?.id ?? 0;
  }
  const teamFilter = Number(params.team) || 0;
  const position = ["GOALKEEPER","DEFENDER","MIDFIELDER","FORWARD"].includes((params.position??"").toUpperCase()) ? (params.position!.toUpperCase() as "GOALKEEPER"|"DEFENDER"|"MIDFIELDER"|"FORWARD") : "ALL";
  const query = (params.q ?? "").trim();
  const standingMode = params.table === "home" || params.table === "away" ? params.table : "overall";
  const now = new Date();
  const week = Math.max(-1, Math.min(1, Number(params.week) || 0));
  const weekStart = new Date(now); weekStart.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7) + week * 7); weekStart.setUTCHours(0,0,0,0);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);

  let [fixtures, players, scorers, finishedMatches, leaguesRaw, teamMatches, predictionSnapshot, europeCupContext] = await Promise.all([
    view === "fixtures" ? prisma.match.findMany({
      where: { season: { year: ACTIVE_SEASON_YEAR, ...(leagueFilter ? { leagueId: leagueFilter } : {}) }, ...(teamFilter ? { OR: [{ homeTeamId: teamFilter }, { awayTeamId: teamFilter }] } : {}), kickoffAt: { gte: weekStart, lt: weekEnd } },
      orderBy: { kickoffAt: "asc" }, take: 120,
      include: { season: { include: { league: true } }, homeTeam: true, awayTeam: true, featureValues: { include: { feature: true } } },
    }) : Promise.resolve([]),
    view === "players" ? prisma.playerSeasonStatistic.findMany({
      where: { season: { year: ACTIVE_SEASON_YEAR, ...(leagueFilter ? { leagueId: leagueFilter } : {}) }, ...(teamFilter ? { teamId: teamFilter } : {}), appearances: { gt: 0 }, ...(position !== "ALL" || query ? { player: { ...(position !== "ALL" ? { position } : {}), ...(query ? { name: { contains: query, mode: "insensitive" } } : {}) } } : {}) },
      orderBy: [{ appearances: "desc" }, { averageRating: "desc" }, { minutes: "desc" }], take: 80,
      include: {
        player: {
          include: {
            injuries: { where: { actualReturnDate: null }, take: 1 },
            country: { select: { name: true, code: true, flagUrl: true } },
          },
        },
        team: true,
        season: { include: { league: true } },
      },
    }) : Promise.resolve([]),
    view === "scorers" ? prisma.playerSeasonStatistic.findMany({
      where: { season: { year: ACTIVE_SEASON_YEAR, ...(leagueFilter ? { leagueId: leagueFilter } : {}) }, ...(teamFilter ? { teamId: teamFilter } : {}), appearances: { gt: 0 }, ...(query ? { player: { name: { contains: query, mode: "insensitive" } } } : {}) },
      orderBy: [{ goals: "desc" }, { assists: "desc" }, { minutes: "asc" }], take: 50,
      include: {
        player: {
          include: {
            injuries: { where: { actualReturnDate: null }, take: 1 },
            country: { select: { name: true, code: true, flagUrl: true } },
          },
        },
        team: true,
        season: { include: { league: true } },
      },
    }) : Promise.resolve([]),
    (view === "fixtures" || view === "standings") ? prisma.match.findMany({
      where: { season: { year: ACTIVE_SEASON_YEAR }, status: "FINISHED", kickoffAt: { lt: now } },
      orderBy: { kickoffAt: "asc" },
      include: { season: { include: { league: true } }, homeTeam: true, awayTeam: true, teamStatistics: true },
    }) : Promise.resolve([]),
    prisma.league.findMany({ where: { seasons: { some: { year: ACTIVE_SEASON_YEAR } } }, orderBy: { name: "asc" }, select: { id: true, name: true, apiId: true } }),
    prisma.match.findMany({ where: { season: { year: ACTIVE_SEASON_YEAR, ...(leagueFilter ? { leagueId: leagueFilter } : {}) } }, select: { homeTeam: { select: { id: true, name: true } }, awayTeam: { select: { id: true, name: true } } } }),
    view === "fixtures" ? loadDashboardPredictionSnapshot(20_000) : Promise.resolve([]),
    view === "standings" ? loadEuropeCupContext(ACTIVE_SEASON_YEAR) : Promise.resolve(null),
  ]);
  const europeByTeamId = europeCupContext?.byTeamId ?? {};
  const leagues = sortLeaguesByCompetitionPriority(leaguesRaw);
  const teamMap = new Map<number,{id:number;name:string}>(); for (const match of teamMatches) { teamMap.set(match.homeTeam.id,match.homeTeam); teamMap.set(match.awayTeam.id,match.awayTeam); } const teams=[...teamMap.values()].sort((a,b)=>a.name.localeCompare(b.name,"tr"));
  const predictionByMatch = new Map(predictionSnapshot.map(item => [item.matchId, item]));

  const points = new Map<string, number>();
  for (const match of finishedMatches) {
    if (match.homeScore === null || match.awayScore === null) continue;
    const homeKey = `${match.seasonId}:${match.homeTeamId}`;
    const awayKey = `${match.seasonId}:${match.awayTeamId}`;
    points.set(homeKey, (points.get(homeKey) ?? 0) + (match.homeScore > match.awayScore ? 3 : match.homeScore === match.awayScore ? 1 : 0));
    points.set(awayKey, (points.get(awayKey) ?? 0) + (match.awayScore > match.homeScore ? 3 : match.homeScore === match.awayScore ? 1 : 0));
  }
  const leaderBySeason = new Map<number, number>();
  for (const [key, value] of points) {
    const [seasonId, teamId] = key.split(":").map(Number);
    const current = leaderBySeason.get(seasonId);
    if (current === undefined || value > (points.get(`${seasonId}:${current}`) ?? -1)) leaderBySeason.set(seasonId, teamId);
  }
  const recentForm = (teamId: number, kickoffAt: Date, side: "any" | "home" | "away" = "any"): FormResult[] =>
    finishedMatches
      .filter((match) => {
        if (match.kickoffAt >= kickoffAt || match.homeScore === null || match.awayScore === null) return false;
        if (side === "home") return match.homeTeamId === teamId;
        if (side === "away") return match.awayTeamId === teamId;
        return match.homeTeamId === teamId || match.awayTeamId === teamId;
      })
      .slice(-5)
      .map((match) => {
        const home = match.homeTeamId === teamId;
        const own = home ? match.homeScore! : match.awayScore!;
        const opponent = home ? match.awayScore! : match.homeScore!;
        return own > opponent ? "W" : own < opponent ? "L" : "D";
      });
  const tipTranslate = (source: string) => translateUiText(source, locale);
  const fixturesForWeek = view === "fixtures" ? fixtures : [];

  if (view === "fixtures" && fixtures.length) {
    await syncMissingFixtureReferees(
      fixtures.map((match) => ({
        id: match.id,
        apiId: match.apiId,
        referee: match.referee,
        venueName: match.venueName,
        venueCity: match.venueCity,
        kickoffAt: match.kickoffAt,
        status: match.status,
      })),
      // Free plan ≈10 req/min; keep first paint snappy and fill on revisits.
      { maxFixtures: 8 },
    );
    const refreshed = await prisma.match.findMany({
      where: { id: { in: fixtures.map((match) => match.id) } },
      select: {
        id: true,
        referee: true,
        venueName: true,
        venueCity: true,
        status: true,
        homeScore: true,
        awayScore: true,
        _count: { select: { teamStatistics: true } },
      },
    });
    const refreshedById = new Map(refreshed.map((row) => [row.id, row]));
    for (const match of fixtures) {
      const next = refreshedById.get(match.id);
      if (!next) continue;
      match.referee = next.referee;
      match.venueName = next.venueName ?? match.venueName;
      match.venueCity = next.venueCity ?? match.venueCity;
      match.status = next.status;
      match.homeScore = next.homeScore;
      match.awayScore = next.awayScore;
    }

    const needStats = fixtures.filter(
      (match) =>
        match.status === "FINISHED" &&
        Boolean(match.referee?.trim()) &&
        (refreshedById.get(match.id)?._count.teamStatistics ?? 0) < 2,
    );
    if (needStats.length) {
      await syncRefereeMatchStatistics(
        needStats.map((match) => ({
          id: match.id,
          apiId: match.apiId,
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          _count: refreshedById.get(match.id)?._count,
        })),
        { maxMatches: 12 },
      );
    }

    // Rebuild finished history after status/referee/stat backfill so profiles
    // on this same request see cards/match averages for week fixtures.
    finishedMatches = await prisma.match.findMany({
      where: { season: { year: ACTIVE_SEASON_YEAR }, status: "FINISHED", kickoffAt: { lt: now } },
      orderBy: { kickoffAt: "asc" },
      include: { season: { include: { league: true } }, homeTeam: true, awayTeam: true, teamStatistics: true },
    });
  }

  const weatherByMatch =
    view === "fixtures" && fixturesForWeek.length
      ? await resolveMatchWeatherBatch(
          fixturesForWeek.map((match) => ({
            matchId: match.id,
            kickoffAt: match.kickoffAt,
            venueCity: match.venueCity ?? match.homeTeam.venueCity ?? null,
          })),
          { locale, maxFetches: 16 },
        )
      : new Map();

  const refereeProfiles =
    view === "fixtures"
      ? buildRefereeProfileMap(
          fixtures.map((match) => match.referee),
          finishedMatches,
        )
      : new Map();

  const weekFixtureRows: WeekFixtureRow[] =
    view === "fixtures"
      ? fixturesForWeek.map((match) => {
          const homeForm = recentForm(match.homeTeamId, match.kickoffAt);
          const awayForm = recentForm(match.awayTeamId, match.kickoffAt);
          const homeVenueForm = recentForm(match.homeTeamId, match.kickoffAt, "home");
          const awayVenueForm = recentForm(match.awayTeamId, match.kickoffAt, "away");
          const leader = leaderBySeason.get(match.seasonId);
          const prediction = predictionByMatch.get(match.id);
          const refereeName = match.referee?.trim() || null;
          const profile = refereeName ? refereeProfiles.get(refereeName) ?? null : null;
          const formTip = buildMatchFormTip(
            {
              homeTeam: match.homeTeam.name,
              awayTeam: match.awayTeam.name,
              homeRecentResults: homeForm,
              awayRecentResults: awayForm,
              homeVenueResults: homeVenueForm,
              awayVenueResults: awayVenueForm,
            },
            tipTranslate,
          );
          return {
            id: match.id,
            kickoffAt: match.kickoffAt,
            referee: refereeName,
            refereeProfile: profile
              ? {
                  matches: profile.matches,
                  averageCards: profile.averageCards,
                  style: profile.style,
                  styleLabel: profile.styleLabel,
                }
              : null,
            venueName: match.venueName ?? match.homeTeam.venueName,
            venueCapacity: match.homeTeam.venueCapacity,
            leagueName: match.season.league.name,
            leagueApiId: match.season.league.apiId ?? null,
            leagueLogoUrl: match.season.league.logoUrl,
            formTip,
            home: {
              id: match.homeTeamId,
              name: match.homeTeam.name,
              logoUrl: match.homeTeam.logoUrl,
              form: homeForm,
              homeForm: homeVenueForm,
              isLeader: leader === match.homeTeamId,
              isHot: hasHotSupport(match.homeTeam.name),
              favoritePct:
                prediction?.predictedOutcome === "HOME" ? prediction.predictedProbability : null,
            },
            away: {
              id: match.awayTeamId,
              name: match.awayTeam.name,
              logoUrl: match.awayTeam.logoUrl,
              form: awayForm,
              awayForm: awayVenueForm,
              isLeader: leader === match.awayTeamId,
              isHot: hasHotSupport(match.awayTeam.name),
              favoritePct:
                prediction?.predictedOutcome === "AWAY" ? prediction.predictedProbability : null,
            },
            weather: weatherByMatch.get(match.id) ?? null,
          };
        })
      : [];

  const weekFixtureIds = new Set(weekFixtureRows.map((row) => row.id));
  const recentResults = [...finishedMatches]
    .reverse()
    .filter(
      (match) =>
        (!leagueFilter || match.season.leagueId === leagueFilter) &&
        (!teamFilter || match.homeTeamId === teamFilter || match.awayTeamId === teamFilter) &&
        // Avoid duplicating matches already listed in the week fixture panel above.
        !weekFixtureIds.has(match.id),
    )
    .filter((match, index, list) => list.findIndex((row) => row.id === match.id) === index)
    .slice(0, 20);
  const selectedLeague=leagues.find(item=>item.id===leagueFilter); const selectedMeta=ACTIVE_COMPETITIONS.find(item=>item.apiId===selectedLeague?.apiId);
  const stageOf=(round:string|null)=>{const value=(round??"").toLocaleLowerCase("tr-TR");if(value.includes("qualif"))return"Elemeler";if(value.includes("play-off")||value.includes("playoff"))return"Play-off";if(value.includes("league phase"))return"Lig Aşaması";if(value.includes("group"))return"Grup Aşaması";if(value.includes("round of")||value.includes("quarter")||value.includes("semi")||value.includes("final"))return"Eleme Turları";return"Normal Sezon";};
  const leagueMatches=finishedMatches.filter(item=>item.season.leagueId===leagueFilter); const stages=[...new Set(leagueMatches.map(item=>stageOf(item.round)))]; const requestedStage=stages.find(item=>item===params.stage); const activeStage=requestedStage??stages.find(item=>item==="Lig Aşaması"||item==="Normal Sezon")??stages[0];
  const standingMap = new Map<number,{id:number;name:string;logoUrl:string|null;venueName:string|null;venueCapacity:number|null;played:number;won:number;drawn:number;lost:number;gf:number;ga:number;points:number}>();
  if (leagueFilter) for (const match of leagueMatches.filter(item=>selectedMeta?.kind!=="EUROPEAN_CUP"||stageOf(item.round)===activeStage)) {
    if (match.homeScore===null||match.awayScore===null) continue;
    const home=standingMap.get(match.homeTeamId)??{id:match.homeTeamId,name:match.homeTeam.name,logoUrl:match.homeTeam.logoUrl,venueName:match.homeTeam.venueName,venueCapacity:match.homeTeam.venueCapacity,played:0,won:0,drawn:0,lost:0,gf:0,ga:0,points:0};
    const away=standingMap.get(match.awayTeamId)??{id:match.awayTeamId,name:match.awayTeam.name,logoUrl:match.awayTeam.logoUrl,venueName:match.awayTeam.venueName,venueCapacity:match.awayTeam.venueCapacity,played:0,won:0,drawn:0,lost:0,gf:0,ga:0,points:0};
    if (standingMode !== "away") { home.played++; home.gf+=match.homeScore; home.ga+=match.awayScore; }
    if (standingMode !== "home") { away.played++; away.gf+=match.awayScore; away.ga+=match.homeScore; }
    if(match.homeScore>match.awayScore){if(standingMode !== "away"){home.won++;home.points+=3;}if(standingMode !== "home")away.lost++;}else if(match.awayScore>match.homeScore){if(standingMode !== "home"){away.won++;away.points+=3;}if(standingMode !== "away")home.lost++;}else{if(standingMode !== "away"){home.drawn++;home.points++;}if(standingMode !== "home"){away.drawn++;away.points++;}}
    standingMap.set(home.id,home); standingMap.set(away.id,away);
  }
  const standings=[...standingMap.values()].sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf);
  const dateKey=(value:Date)=>new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Europe/Istanbul"}).format(value);
  const standingsFinished=leagueMatches.filter(item=>(selectedMeta?.kind!=="EUROPEAN_CUP"||stageOf(item.round)===activeStage)&&item.homeScore!==null&&item.awayScore!==null);
  const latestStandingsMatchDay=standingsFinished.length?dateKey(standingsFinished[standingsFinished.length-1]!.kickoffAt):null;
  const previousStandingPoints=new Map<number,{gf:number;ga:number;points:number}>();
  for(const team of standingMap.values())previousStandingPoints.set(team.id,{gf:0,ga:0,points:0});
  for(const match of standingsFinished){
    if(latestStandingsMatchDay&&dateKey(match.kickoffAt)===latestStandingsMatchDay)continue;
    const home=previousStandingPoints.get(match.homeTeamId),away=previousStandingPoints.get(match.awayTeamId);
    if(!home||!away)continue;
    if(standingMode!=="away"){home.gf+=match.homeScore!;home.ga+=match.awayScore!;}
    if(standingMode!=="home"){away.gf+=match.awayScore!;away.ga+=match.homeScore!;}
    if(match.homeScore!>match.awayScore!){if(standingMode!=="away")home.points+=3;}
    else if(match.awayScore!>match.homeScore!){if(standingMode!=="home")away.points+=3;}
    else{if(standingMode!=="away")home.points++;if(standingMode!=="home")away.points++;}
  }
  const previousStandingPositions=new Map([...previousStandingPoints.entries()].sort(([,a],[,b])=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf).map(([id],index)=>[id,index+1]));
  const standingMovement=(teamId:number,position:number)=>{const previousPosition=previousStandingPositions.get(teamId);return previousPosition?previousPosition-position:0;};

  const t = tipTranslate;
  const title = t(view === "fixtures" ? "Fixture centre" : view === "players" ? "Player centre" : view === "scorers" ? "Top scorers" : "Standings");
  const description = t(view === "fixtures" ? "Matches from the previous, current and upcoming week." : view === "players" ? "Season performance for active squad players." : view === "scorers" ? "Attack leaders by goals, assists and minutes." : "Standings for the selected league from verified results.");
  return <main className={member.shell}>
    <MemberPortalHeader plan={user.plan} active={view}/>
    <nav className={styles.standingModeLinks} aria-label={t("Standings view")}><span>{t("Table view")}</span><Link data-active={standingMode === "overall"} href={`/member/professional?view=standings&league=${leagueFilter}`}>{t("General")}</Link><Link data-active={standingMode === "home"} href={`/member/professional?view=standings&league=${leagueFilter}&table=home`}>{t("Home ground")}</Link><Link data-active={standingMode === "away"} href={`/member/professional?view=standings&league=${leagueFilter}&table=away`}>{t("Away")}</Link></nav>
    <div className={member.page}>
      <section className={member.welcome}><div><p><i/> WINIQ · {t("PROFESSIONAL DATA CENTRE")}</p><h1>{title}</h1><span>{description}</span></div></section>
      <nav className={styles.tabs}>{(["fixtures", "players", "scorers", "standings"] as View[]).map(item => <Link data-active={item === view} href={`/member/professional?view=${item}${leagueFilter?`&league=${leagueFilter}`:""}`} key={item}>{t(item === "fixtures" ? "Fixture centre" : item === "players" ? "Players" : item === "scorers" ? "Top scorers" : "Standings")}</Link>)}<Link href="/member/europe-league-follow">{t("Europe then league")}</Link><Link href="/member/professional/special">{t("Special List")}</Link></nav>
      <ProfessionalLeagueTabs className={styles.leagueTabs} view={view} selectedLeagueId={leagueFilter} leagues={leagues}/>
      {view === "fixtures" ? <><nav className={styles.weekTabs}>{[[-1,`← ${t("Previous week")}`],[0,t("This week")],[1,`${t("Next week")} →`]].map(([value,label])=><Link data-active={week===Number(value)} href={`/member/professional?view=fixtures&week=${value}${leagueFilter?`&league=${leagueFilter}`:""}${teamFilter?`&team=${teamFilter}`:""}`} key={value}>{label}</Link>)}</nav><form className={styles.filters} action="/member/professional"><input type="hidden" name="view" value="fixtures"/><input type="hidden" name="week" value={week}/><label><span>{t("League")}</span><select name="league" defaultValue={leagueFilter}>{leagues.map(league=><option value={league.id} key={league.id}>{league.name}</option>)}<option value="0">{t("All leagues")}</option></select></label><label><span>{t("Team")}</span><select name="team" defaultValue={teamFilter}><option value="00">{t("All teams")}</option>{teams.map(team=><option value={team.id} key={team.id}>{team.name}</option>)}</select></label><button type="submit">{t("Fetch list")}</button><Link href={`/member/professional?view=fixtures${leagueFilter?`&league=${leagueFilter}`:""}`}>{t("Clear")}</Link></form>
      <MemberWeekFixtures
        title={week === -1 ? t("Previous week") : week === 1 ? t("Next week") : t("This week's matches")}
        rangeLabel={`${formatDate(weekStart)} – ${formatDate(new Date(weekEnd.getTime() - 1))}`}
        rows={weekFixtureRows}
      />
      <MemberRecentResults
        matches={recentResults.map((match) => {
          const home = match.teamStatistics.find((row) => row.teamId === match.homeTeamId);
          const away = match.teamStatistics.find((row) => row.teamId === match.awayTeamId);
          return {
            id: match.id,
            kickoffLabel: formatDate(match.kickoffAt),
            leagueName: match.season.league.name,
            homeName: match.homeTeam.name,
            awayName: match.awayTeam.name,
            homeTeamId: match.homeTeamId,
            awayTeamId: match.awayTeamId,
            homeScore: match.homeScore,
            awayScore: match.awayScore,
            homeStats: home
              ? {
                  shots: home.shots,
                  shotsOnTarget: home.shotsOnTarget,
                  possession: home.possession,
                  corners: home.corners,
                  yellowCards: home.yellowCards,
                  expectedGoals: home.expectedGoals,
                }
              : null,
            awayStats: away
              ? {
                  shots: away.shots,
                  shotsOnTarget: away.shotsOnTarget,
                  possession: away.possession,
                  corners: away.corners,
                  yellowCards: away.yellowCards,
                  expectedGoals: away.expectedGoals,
                }
              : null,
          };
        })}
      />
      </> : null}
      {view === "players" ? <><nav className={styles.teamTabs}><Link data-active={!teamFilter} href={`/member/professional?view=players${leagueFilter?`&league=${leagueFilter}`:""}`}>Tüm takımlar</Link>{teams.map(team=><Link data-active={team.id===teamFilter} href={`/member/professional?view=players${leagueFilter?`&league=${leagueFilter}`:""}&team=${team.id}`} key={team.id}>{team.name}</Link>)}</nav>{teamFilter?<p style={{margin:"0 0 12px",fontSize:13,fontWeight:700}}><Link href={`/member/teams/${teamFilter}`}>→ {teams.find(t=>t.id===teamFilter)?.name??"Takım"} takım merkezi</Link></p>:null}<section className={styles.metrics}><article><span>Kadro</span><strong>{players.length}</strong></article><article><span>Oynayan</span><strong>{players.filter(row=>row.appearances>0).length}</strong></article><article><span>Eksik / sakat</span><strong>{players.filter(row=>row.player.injuries.length).length}</strong></article><article><span>Yıldız oyuncu</span><strong>{players.filter(row=>(row.averageRating??0)>=7.5||row.goals+row.assists>=10).length}</strong></article></section><form className={styles.playerTools} action="/member/professional"><input type="hidden" name="view" value="players"/><input type="hidden" name="league" value={leagueFilter}/><input type="hidden" name="team" value={teamFilter}/><nav>{[["ALL","Tümü"],["GOALKEEPER","Kaleci"],["DEFENDER","Defans"],["MIDFIELDER","Orta Saha"],["FORWARD","Forvet"]].map(([key,label])=><Link data-active={position===key} href={`/member/professional?view=players&league=${leagueFilter}&team=${teamFilter}&position=${key}`} key={key}>{label}</Link>)}</nav><input name="q" defaultValue={query} placeholder="Oyuncu ara…"/><button>Ara</button></form><section className={styles.panel}><header><div><h2>Kadro ve sezon performansı</h2><small>★ Rating 7.50+ veya 10+ gol katkısı olan yıldız oyuncu</small></div><span>{players.length} oyuncu</span></header><div className={styles.playerCards}>{players.map(row=>{const star=(row.averageRating??0)>=7.5||row.goals+row.assists>=10;return <Link className={`${styles.playerCard} ${star?styles.starCard:""}`} href={`/member/players/${row.playerId}`} key={row.id}><div className={styles.playerCardHead}><PlayerCardIdentity name={row.player.name} photoUrl={row.player.photoUrl} star={star} injury={row.player.injuries.length>0} locale="tr" source={{ nationality: row.player.nationality, position: row.player.position, detailedPosition: row.player.detailedPosition, marketValue: row.player.marketValue, marketValueCurrency: row.player.marketValueCurrency, country: row.player.country }} /><strong>{row.goals} gol · {row.assists} asist</strong></div><div className={styles.playerDetails}><span>Maç / ilk 11<b>{row.appearances} / {row.starts}</b></span><span>Dakika<b>{row.minutes}</b></span><span>Rating<b>{row.averageRating?.toFixed(2)??"—"}</b></span><span>Şut / isabet<b>{row.shots} / {row.shotsOnTarget}</b></span><span>Pas / isabet<b>{row.passes} / {row.passAccuracy??"—"}%</b></span><span>Kilit pas<b>{row.keyPasses}</b></span><span>Dribbling<b>{row.successfulDribbles}/{row.dribbleAttempts}</b></span><span>İkili mücadele<b>{row.duelsWon}/{row.duels}</b></span><span>Kart S/K<b>{row.yellowCards}/{row.redCards}</b></span><span>Boy / kilo<b>{row.player.heightCm??"—"} / {row.player.weightKg??"—"}</b></span></div></Link>})}</div></section></> : null}
      {view === "scorers" ? <><section className={styles.metrics}><article><span>Lider</span><strong>{scorers[0]?.player.name??"—"}</strong></article><article><span>Lider gol</span><strong>{scorers[0]?.goals??0}</strong></article><article><span>Gol atan oyuncu</span><strong>{scorers.filter(row=>row.goals>0).length}</strong></article><article><span>Toplam gol</span><strong>{scorers.reduce((sum,row)=>sum+row.goals,0)}</strong></article></section><form className={styles.scorerTools} action="/member/professional"><input type="hidden" name="view" value="scorers"/><input type="hidden" name="league" value={leagueFilter}/><select name="team" defaultValue={teamFilter}><option value="0">Tüm takımlar</option>{teams.map(team=><option value={team.id} key={team.id}>{team.name}</option>)}</select><input name="q" defaultValue={query} placeholder="Golcü ara…"/><button>Listeyi getir</button></form><section className={styles.panel}><header><h2>Gol & hücum liderleri</h2><span>İlk {scorers.length}</span></header><div className={styles.scorerCards}>{scorers.map((row,index)=><Link className={`${styles.scorerCard} ${index<3?styles.podium:""}`} href={`/member/players/${row.playerId}`} key={row.id}><div className={styles.playerCardHead}><b className={styles.rank}>#{index+1}</b><PlayerCardIdentity name={row.player.name} photoUrl={row.player.photoUrl} injury={row.player.injuries.length>0} locale="tr" extraMeta={`${row.team.name} · ${row.appearances} maç`} source={{ nationality: row.player.nationality, position: row.player.position, detailedPosition: row.player.detailedPosition, marketValue: row.player.marketValue, marketValueCurrency: row.player.marketValueCurrency, country: row.player.country }} /><strong>{row.goals} GOL</strong></div><div className={styles.playerDetails}><span>Asist<b>{row.assists}</b></span><span>Dakika<b>{row.minutes}</b></span><span>Gol / 90<b>{row.minutes?(row.goals*90/row.minutes).toFixed(2):"—"}</b></span><span>Gol başına dk.<b>{row.goals?Math.round(row.minutes/row.goals):"—"}</b></span><span>Şut / isabet<b>{row.shots}/{row.shotsOnTarget}</b></span><span>Rating<b>{row.averageRating?.toFixed(2)??"—"}</b></span><span>Penaltı gol/kaçan<b>{row.penaltiesScored}/{row.penaltiesMissed}</b></span><span>İlk 11<b>{row.starts}</b></span></div></Link>)}</div></section></> : null}
      {view === "standings" ? !leagueFilter?<section className={styles.emptyState}><strong>Bir lig seçin</strong><span>Puan durumunu görmek için yukarıdaki liglerden birini seçin.</span></section>:<>{selectedMeta?.kind==="EUROPEAN_CUP"?<nav className={styles.stageTabs}>{stages.map(stage=><Link data-active={stage===activeStage} href={`/member/professional?view=standings&league=${leagueFilter}&stage=${encodeURIComponent(stage)}`} key={stage}>{stage}</Link>)}</nav>:null}{activeStage==="Eleme Turları"?<section className={styles.stageNote}>Eleme turlarında ortak lig tablosu oluşturulmaz. Buradaki sıralama yalnız seçilen tur maçlarının bilgi özetidir.</section>:null}<section className={styles.panel}><header><div><h2>{selectedLeague?.name} · {activeStage} puan durumu</h2><small>Play-off, eleme, grup ve lig aşamaları birbirine karıştırılmaz.</small></div><span>{standings.length} takım</span></header><div className={styles.standingsWrap}><div className={`${styles.standingRow} ${styles.standingHead}`}><span>#</span><span>Takım</span><span>Hareket</span><span>O</span><span>G</span><span>B</span><span>M</span><span>AG</span><span>YG</span><span>AV</span><span>P</span><span>Form</span></div>{standings.map((row,index)=>{const position=index+1;const movement=standingMovement(row.id,position);const europeProfile=selectedMeta?.kind==="EUROPEAN_CUP"?null:europeByTeamId[row.id]??null;return <div className={styles.standingRow} key={row.id}><b>{position}</b><span className={styles.standingTeam}>{row.logoUrl?<Image src={row.logoUrl} alt="" width={28} height={28}/>:null}<strong><Link href={`/member/teams/${row.id}`}>{row.name}</Link></strong>{index===0?<em>★ Lider</em>:null}<EuropeCupBadges profile={europeProfile} locale="tr" showRank /></span><span className={movement>0?styles.rankUp:movement<0?styles.rankDown:styles.rankSame}>{movement>0?`▲ ${movement}`:movement<0?`▼ ${Math.abs(movement)}`:"—"}</span><span>{row.played}</span><span>{row.won}</span><span>{row.drawn}</span><span>{row.lost}</span><span>{row.gf}</span><span>{row.ga}</span><span>{row.gf-row.ga>0?`+${row.gf-row.ga}`:row.gf-row.ga}</span><b>{row.points}</b><span className="form-result-badge">{Array.from({length:5},(_,i)=>recentForm(row.id,now)[i]??null).map((result,i)=>result?<i className="form-result-dot" data-result={result} key={i}>{result==="W"?"G":result==="D"?"B":"M"}</i>:<i className="form-result-missing" key={i}>—</i>)}</span></div>})}</div></section></> : null}
      <footer className={styles.footer}><b data-no-translate>WINIQ</b><span>Bu ekran yalnızca bilgi sunar; kullanıcı kendi kararını verir.</span></footer>
    </div>
  </main>;
}
