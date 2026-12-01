import type { ReactNode } from "react";

import type { MatchCompareSignals } from "@/lib/match-compare-signals";
import type { MatchDataPanelBundle } from "@/lib/match-data-panel";
import {
  MATCH_DATA_UNAVAILABLE,
  normalizeDisplayProbabilities,
  pickFormWindow,
} from "@/lib/match-data-panel-shared";
import type { MatchContextSummary } from "@/lib/match-context-summary";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";

import styles from "./match-data-panel.module.css";

type Props = {
  panel: MatchDataPanelBundle;
  prediction: DashboardPrediction | null;
  matchContext: MatchContextSummary | null;
  compareSignals: MatchCompareSignals | null;
  homeRecent: Array<"W" | "D" | "L">;
  awayRecent: Array<"W" | "D" | "L">;
  showProbabilities: boolean;
  isFinished: boolean;
  tr: (source: string) => string;
  locale: "tr" | "en";
};

function fmtTime(value: Date | null, locale: "tr" | "en") {
  if (!value) return null;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

function FormDots({ results }: { results: Array<"W" | "D" | "L"> }) {
  if (!results.length) {
    return <span className={styles.muted}>{MATCH_DATA_UNAVAILABLE}</span>;
  }
  return (
    <span className={styles.formDots} aria-label="Recent results">
      {results.slice(-5).map((result, index) => (
        <i className={styles.formDot} data-result={result} key={`${result}-${index}`}>
          {result === "W" ? "G" : result === "D" ? "B" : "M"}
        </i>
      ))}
    </span>
  );
}

function ProbBar({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "home" | "draw" | "away";
}) {
  return (
    <div className={styles.probRow}>
      <span className={styles.probLabel}>{label}</span>
      <div className={styles.probTrack} aria-hidden>
        <span
          className={styles.probFill}
          data-tone={tone}
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </div>
      <strong className={styles.probValue}>%{value.toFixed(1)}</strong>
    </div>
  );
}

function Metric({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <article className={styles.card}>
      <header>
        <h3>{title}</h3>
        <p>{hint}</p>
      </header>
      <div className={styles.cardBody}>{children}</div>
    </article>
  );
}

export function MatchDataPanel({
  panel,
  prediction,
  matchContext,
  compareSignals,
  homeRecent,
  awayRecent,
  showProbabilities,
  isFinished,
  tr,
  locale,
}: Props) {
  const homeForm5 = pickFormWindow(matchContext?.homeForm, 5);
  const homeForm10 = pickFormWindow(matchContext?.homeForm, 10);
  const awayForm5 = pickFormWindow(matchContext?.awayForm, 5);
  const awayForm10 = pickFormWindow(matchContext?.awayForm, 10);

  const probs =
    prediction && showProbabilities
      ? normalizeDisplayProbabilities(
          prediction.homeProbability,
          prediction.drawProbability,
          prediction.awayProbability,
        )
      : null;

  const homeInj = panel.injuries.filter((row) => row.teamId === panel.homeTeamId);
  const awayInj = panel.injuries.filter((row) => row.teamId === panel.awayTeamId);
  const homeLineup = panel.lineups.find((row) => row.teamId === panel.homeTeamId);
  const awayLineup = panel.lineups.find((row) => row.teamId === panel.awayTeamId);

  return (
    <section className={styles.root} aria-label={tr("Match data")}>
      <header className={styles.head}>
        <div>
          <h2>{tr("Match data")}</h2>
          <p>
            {tr("Model estimates only — not a guarantee.")}{" "}
            {isFinished
              ? tr("Probabilities shown are based on pre-match models.")
              : tr("Missing fields stay empty when the source did not provide them.")}
          </p>
        </div>
        <span className={styles.stamp}>
          {tr("Panel built")}: {fmtTime(panel.generatedAt, locale) ?? MATCH_DATA_UNAVAILABLE}
        </span>
      </header>

      <div className={styles.grid}>
        <Metric
          title={tr("Recent form")}
          hint={tr("Last 5 and 10 finished matches before kickoff.")}
        >
          <div className={styles.twoCol}>
            <div>
              <strong>{panel.homeTeamName}</strong>
              <FormDots results={homeRecent} />
              <p className={styles.meta}>
                L5:{" "}
                {homeForm5?.goalsForPerGame != null
                  ? `${homeForm5.goalsForPerGame.toFixed(2)} GF / ${
                      homeForm5.goalsAgainstPerGame?.toFixed(2) ?? "—"
                    } GA`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </p>
              <p className={styles.meta}>
                L10:{" "}
                {homeForm10?.pointsPerGame != null
                  ? `${homeForm10.pointsPerGame.toFixed(2)} PPG`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </p>
            </div>
            <div>
              <strong>{panel.awayTeamName}</strong>
              <FormDots results={awayRecent} />
              <p className={styles.meta}>
                L5:{" "}
                {awayForm5?.goalsForPerGame != null
                  ? `${awayForm5.goalsForPerGame.toFixed(2)} GF / ${
                      awayForm5.goalsAgainstPerGame?.toFixed(2) ?? "—"
                    } GA`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </p>
              <p className={styles.meta}>
                L10:{" "}
                {awayForm10?.pointsPerGame != null
                  ? `${awayForm10.pointsPerGame.toFixed(2)} PPG`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </p>
            </div>
          </div>
        </Metric>

        <Metric
          title={tr("Goals & xG")}
          hint={tr("Season sample before kickoff; blanks mean the feed had no xG.")}
        >
          {compareSignals ? (
            <div className={styles.twoCol}>
              {[compareSignals.home, compareSignals.away].map((side) => (
                <div key={side.teamId}>
                  <strong>{side.teamName}</strong>
                  <p className={styles.meta}>
                    {side.xg
                      ? `G ${side.xg.avgGoals.toFixed(2)} · xG ${side.xg.avgXg.toFixed(2)} · Δ ${
                          side.xg.goalsMinusXg >= 0 ? "+" : ""
                        }${side.xg.goalsMinusXg.toFixed(2)}`
                      : tr("xG sample limited")}
                  </p>
                  <p className={styles.meta}>
                    {side.rank != null ? `${tr("Rank")} #${side.rank}` : tr("Rank unavailable")}
                    {side.points != null ? ` · ${side.points} ${tr("pts")}` : ""}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.muted}>{tr(MATCH_DATA_UNAVAILABLE)}</p>
          )}
        </Metric>

        <Metric
          title={tr("Squad & absences")}
          hint={tr("Injuries and predicted/confirmed lineups from API-Football when stored.")}
        >
          <div className={styles.twoCol}>
            <div>
              <strong>{panel.homeTeamName}</strong>
              <p className={styles.meta}>
                {homeLineup
                  ? `${homeLineup.isConfirmed ? tr("Confirmed lineup") : tr("Predicted lineup")}${
                      homeLineup.formation ? ` · ${homeLineup.formation}` : ""
                    } · ${homeLineup.starterCount} ${tr("starters")}`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </p>
              {homeInj.length ? (
                <ul className={styles.list}>
                  {homeInj.slice(0, 6).map((row) => (
                    <li key={`${row.teamId}-${row.playerName}`}>
                      {row.playerName}
                      {row.injuryType ? ` · ${row.injuryType}` : ""} · {row.status}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted}>{tr(MATCH_DATA_UNAVAILABLE)}</p>
              )}
            </div>
            <div>
              <strong>{panel.awayTeamName}</strong>
              <p className={styles.meta}>
                {awayLineup
                  ? `${awayLineup.isConfirmed ? tr("Confirmed lineup") : tr("Predicted lineup")}${
                      awayLineup.formation ? ` · ${awayLineup.formation}` : ""
                    } · ${awayLineup.starterCount} ${tr("starters")}`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </p>
              {awayInj.length ? (
                <ul className={styles.list}>
                  {awayInj.slice(0, 6).map((row) => (
                    <li key={`${row.teamId}-${row.playerName}`}>
                      {row.playerName}
                      {row.injuryType ? ` · ${row.injuryType}` : ""} · {row.status}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted}>{tr(MATCH_DATA_UNAVAILABLE)}</p>
              )}
            </div>
          </div>
        </Metric>

        <Metric
          title={tr("Rest days")}
          hint={tr("Days since each team's previous finished match.")}
        >
          <div className={styles.twoCol}>
            <p>
              <strong>{panel.homeTeamName}</strong>
              <span className={styles.meta}>
                {panel.homeRestDays != null
                  ? `${panel.homeRestDays} ${tr("days")}`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </span>
            </p>
            <p>
              <strong>{panel.awayTeamName}</strong>
              <span className={styles.meta}>
                {panel.awayRestDays != null
                  ? `${panel.awayRestDays} ${tr("days")}`
                  : tr(MATCH_DATA_UNAVAILABLE)}
              </span>
            </p>
          </div>
        </Metric>

        <Metric
          title={tr("Weather & venue")}
          hint={tr("Open-Meteo forecast for the venue city near kickoff.")}
        >
          <p className={styles.meta}>
            {panel.weather?.text ? panel.weather.text : tr(MATCH_DATA_UNAVAILABLE)}
          </p>
        </Metric>

        <Metric
          title={tr("Match probabilities")}
          hint={tr("Home / Draw / Away from the published pre-match model. Bars include labels.")}
        >
          {probs && probs.sum > 0 ? (
            <div className={styles.probs}>
              <ProbBar label={tr("Home")} value={probs.home} tone="home" />
              <ProbBar label={tr("Draw")} value={probs.draw} tone="draw" />
              <ProbBar label={tr("Away")} value={probs.away} tone="away" />
              {prediction ? (
                <p className={styles.meta}>
                  {tr("Expected goals")}: {prediction.expectedHomeGoals.toFixed(2)} –{" "}
                  {prediction.expectedAwayGoals.toFixed(2)}
                  {" · "}
                  {tr("Model confidence")}: %{prediction.confidenceScore.toFixed(0)}
                </p>
              ) : null}
              {isFinished ? (
                <p className={styles.finishedNote}>
                  {tr("Actual result (final)")} ≠ {tr("Model predictions")}
                </p>
              ) : null}
            </div>
          ) : (
            <p className={styles.muted}>
              {showProbabilities
                ? tr(MATCH_DATA_UNAVAILABLE)
                : tr("Upgrade plan to see match probabilities.")}
            </p>
          )}
        </Metric>

        <Metric
          title={tr("Data quality")}
          hint={tr("Higher score means more complete pre-match inputs for this fixture.")}
        >
          <p className={styles.quality}>
            {panel.dataQualityScore != null
              ? `${panel.dataQualityScore.toFixed(0)} / 100`
              : tr(MATCH_DATA_UNAVAILABLE)}
          </p>
          {panel.dataQualityNote ? <p className={styles.meta}>{panel.dataQualityNote}</p> : null}
        </Metric>
      </div>

      <footer className={styles.sources}>
        <h3>{tr("Sources & freshness")}</h3>
        <ul>
          {panel.sources.map((source) => (
            <li key={source.label}>
              <span>{source.label}</span>
              <time>{fmtTime(source.fetchedAt, locale) ?? tr(MATCH_DATA_UNAVAILABLE)}</time>
            </li>
          ))}
        </ul>
      </footer>
    </section>
  );
}
