import {
  PageShell,
} from "@/components/page-shell";

import {
  PredictionsWorkspace,
} from "@/components/predictions-workspace";

import {
  DAY_LIST_COMPETITION_API_IDS,
} from "@/config/competitions";

import {
  ACTIVE_SEASON_YEAR,
  isDateInSeason,
} from "@/config/season";

import {
  loadEuropeCupContext,
} from "@/lib/europe-cup-context";

import {
  loadDashboardPredictionSnapshot,
} from "@/lib/prediction-dashboard-snapshot";

import {
  prisma,
} from "@/lib/prisma";

import {
  loadPredictionSelectionAuditSnapshot,
} from "@/lib/prediction-selection-audit-snapshot";

import {
  buildTeamFormMap,
} from "@/lib/team-recent-form";

import styles from "./predictions-page.module.css";

const ISTANBUL_TIME_ZONE = "Europe/Istanbul";
const FIXTURE_LOOKAHEAD_DAYS = 21;

function istanbulDateKey(value: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

export default async function PredictionsPage() {
  const pageLoadedAt = new Date();
  const istanbulTodayKey = istanbulDateKey(pageLoadedAt);
  const fixtureWindowStart = new Date(`${istanbulTodayKey}T00:00:00+03:00`);
  const fixtureWindowEnd = new Date(
    fixtureWindowStart.getTime() + FIXTURE_LOOKAHEAD_DAYS * 24 * 60 * 60 * 1000,
  );

  const seasonFixtures =
    await prisma.match.findMany({
      where: {
        season: {
          year:
            ACTIVE_SEASON_YEAR,
          league: {
            apiId: {
              in: [...DAY_LIST_COMPETITION_API_IDS],
            },
          },
        },

        kickoffAt: {
          gte: fixtureWindowStart,
          lt: fixtureWindowEnd,
        },

        status: {
          in: ["SCHEDULED", "LIVE", "FINISHED"],
        },
      },

      select: {
        id:
          true,

        kickoffAt:
          true,

        status:
          true,

        homeScore:
          true,

        awayScore:
          true,

        season: {
          select: {
            league: {
              select: {
                apiId:
                  true,

                name:
                  true,
              },
            },
          },
        },

        homeTeam: {
          select: {
            id:
              true,

            name:
              true,

            logoUrl:
              true,
          },
        },

        awayTeam: {
          select: {
            id:
              true,

            name:
              true,

            logoUrl:
              true,
          },
        },
      },

      orderBy: {
        kickoffAt:
          "asc",
      },

      take:
        5_000,
    });

  const [teamFormMap, europeCupContext, snapshotPredictions, selectionAudits] =
    await Promise.all([
      buildTeamFormMap(ACTIVE_SEASON_YEAR, pageLoadedAt),
      loadEuropeCupContext(ACTIVE_SEASON_YEAR),
      loadDashboardPredictionSnapshot(5_000),
      loadPredictionSelectionAuditSnapshot(20_000),
    ]);

  const fixtures =
    seasonFixtures.map(
      (match) => ({
        matchId:
          match.id,

        kickoffAt:
          match.kickoffAt,

        status:
          match.status,

        leagueApiId:
          match.season.league.apiId,

        leagueName:
          match.season.league.name,

        homeTeam:
          match.homeTeam.name,

        awayTeam:
          match.awayTeam.name,

        homeTeamId:
          match.homeTeam.id,

        awayTeamId:
          match.awayTeam.id,

        homeTeamLogo:
          match.homeTeam.logoUrl,

        awayTeamLogo:
          match.awayTeam.logoUrl,

        homeForm:
          teamFormMap.get(match.homeTeam.id) ?? [],

        awayForm:
          teamFormMap.get(match.awayTeam.id) ?? [],

        homeScore:
          match.homeScore,

        awayScore:
          match.awayScore,
      }),
    );

  const currentFixtureById = new Map(
    fixtures.map((fixture) => [fixture.matchId, fixture]),
  );

  const predictions = snapshotPredictions
    .filter((prediction) => {
      const fixture = currentFixtureById.get(prediction.matchId);

      if (!fixture) return false;

      // Day list is fixture-authoritative for the 9 covered leagues. Keep the
      // published pick attached even after kickoff so the same Istanbul day
      // stays complete (SCHEDULED / LIVE / FINISHED).
      return (
        isDateInSeason(prediction.kickoffAt, ACTIVE_SEASON_YEAR) &&
        Math.abs(prediction.kickoffAt.getTime() - fixture.kickoffAt.getTime()) < 60_000 &&
        prediction.homeTeam === fixture.homeTeam &&
        prediction.awayTeam === fixture.awayTeam &&
        prediction.leagueApiId === fixture.leagueApiId
      );
    })
    .map((prediction) => {
      const fixture = currentFixtureById.get(prediction.matchId);
      if (!fixture) return prediction;
      return {
        ...prediction,
        homeTeamId: prediction.homeTeamId ?? fixture.homeTeamId,
        awayTeamId: prediction.awayTeamId ?? fixture.awayTeamId,
      };
    });

  const chronologicalPredictions =
    [...predictions].sort(
      (
        first,
        second,
      ) =>
        first.kickoffAt.getTime() -
        second.kickoffAt.getTime(),
    );

  return (
    <PageShell>
      <header className={`topbar ${styles.predictionsTopbar}`}>
        <div>
          <p className="eyebrow">
            YAPAY ZEKÂ FUTBOL TAHMİNLERİ
            {" • "}
            {ACTIVE_SEASON_YEAR}
          </p>

          <h1>Canlı Tahminler</h1>

          <p className="subtitle">
            Kilitli %20 ML / %80 Poisson modelinden yayımlanan seçimler, tüm fikstür
            arşivi ve sonuçlar tek çalışma alanında.
          </p>
        </div>

        <span className="mode-badge">YAYIMLANMIŞ VERİ</span>
      </header>

      {predictions.length === 0 &&
      fixtures.length === 0 ? (
        <section className="empty-state">
          <h2>
            No 2026 Season Matches
          </h2>

          <p>
            No fixture or published prediction is available for the active
            2026 season.
          </p>

          <p>
            Run the production refresh to import fixtures and publish the next
            prediction snapshot.
          </p>
        </section>
      ) : (
        <section className={`dashboard-section ${styles.matchCenter}`}>
          <div className={`dashboard-section-header ${styles.matchCenterHeader}`}>
            <div>
              <p className="eyebrow">AKILLI MAÇ MERKEZİ</p>
              <h2>Maçları İncele</h2>
              <p className="dashboard-muted">
                Yayımlanan seçimler yeşil; yalnızca danışmanlık maçları amber.
                Takım ara, lig seç veya önerilen / tüm / biten görünümleri arasında geç.
              </p>
            </div>
          </div>

          <PredictionsWorkspace
            predictions={
              chronologicalPredictions
            }
            fixtures={fixtures}
            selectionAudits={selectionAudits}
            europeCupContext={europeCupContext}
          />
        </section>
      )}

      <div className="dashboard-disclaimer">
        DRAW signals are retained for audit purposes only and do not alter the
        production outcome. Displayed fair odds are calculated from model
        probabilities and are not bookmaker odds.
      </div>
    </PageShell>
  );
}
