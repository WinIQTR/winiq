import type { ReactNode } from "react";
import Link from "next/link";

import type { MatchCompareSignals } from "@/lib/match-compare-signals";
import type { MatchDataPanelBundle } from "@/lib/match-data-panel";
import { playerHubPath } from "@/lib/player-hub-shared";
import { teamHubPath } from "@/lib/team-hub-shared";
import {
  normalizeDisplayProbabilities,
  pickFormWindow,
} from "@/lib/match-data-panel-shared";
import type { MatchContextSummary } from "@/lib/match-context-summary";
import type { DashboardPrediction } from "@/lib/prediction-dashboard-shared";

import styles from "./match-data-panel.module.css";

const UNAVAILABLE = "This information is not available right now.";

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

function FormSquares({ results }: { results: Array<"W" | "D" | "L"> }) {
  if (!results.length) return null;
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

function Empty({ tr }: { tr: (source: string) => string }) {
  return <p className={styles.unavailable}>{tr(UNAVAILABLE)}</p>;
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

function WinIqMark() {
  return (
    <div className={styles.brand} data-no-translate aria-hidden>
      <span className={styles.brandGlyph}>W</span>
      <span className={styles.brandText}>
        Win<em>IQ</em>
      </span>
    </div>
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

  const latestSourceAt =
    panel.sources
      .map((source) => source.fetchedAt)
      .filter((value): value is Date => value != null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? panel.generatedAt;

  const sourceLabel = panel.sources
    .map((source) => source.label.split("·")[0]?.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" · ");

  return (
    <section className={styles.root} aria-label={tr("Match data")}>
      <header className={styles.head}>
        <div className={styles.headLeft}>
          <WinIqMark />
          <div>
            <h2>{tr("Match data")}</h2>
            <p>
              {tr("Model estimates only — not a guarantee.")}{" "}
              {tr("Missing fields stay empty when the source did not provide them.")}
            </p>
          </div>
        </div>
        <div className={styles.headRight}>
          <span>
            <strong>{tr("Source")}</strong>
            {sourceLabel || "API-Football"}
          </span>
          <span>
            <strong>{tr("Last update")}</strong>
            {fmtTime(latestSourceAt, locale) ?? tr(UNAVAILABLE)}
          </span>
        </div>
      </header>

      <div className={styles.grid}>
        <Metric
          title={tr("Recent form")}
          hint={tr("Last 5 and 10 finished matches before kickoff.")}
        >
          <div className={styles.twoCol}>
            <div>
              <strong>
                <Link href={teamHubPath(panel.homeTeamId)}>{panel.homeTeamName}</Link>
              </strong>
              {homeRecent.length ? (
                <FormSquares results={homeRecent} />
              ) : (
                <Empty tr={tr} />
              )}
              <p className={styles.meta}>
                L5:{" "}
                {homeForm5?.goalsForPerGame != null
                  ? `${homeForm5.goalsForPerGame.toFixed(2)} GF / ${
                      homeForm5.goalsAgainstPerGame?.toFixed(2) ?? "—"
                    } GA`
                  : tr(UNAVAILABLE)}
              </p>
              <p className={styles.meta}>
                L10 PPG:{" "}
                {homeForm10?.pointsPerGame != null
                  ? homeForm10.pointsPerGame.toFixed(2)
                  : tr(UNAVAILABLE)}
              </p>
            </div>
            <div>
              <strong>
                <Link href={teamHubPath(panel.awayTeamId)}>{panel.awayTeamName}</Link>
              </strong>
              {awayRecent.length ? (
                <FormSquares results={awayRecent} />
              ) : (
                <Empty tr={tr} />
              )}
              <p className={styles.meta}>
                L5:{" "}
                {awayForm5?.goalsForPerGame != null
                  ? `${awayForm5.goalsForPerGame.toFixed(2)} GF / ${
                      awayForm5.goalsAgainstPerGame?.toFixed(2) ?? "—"
                    } GA`
                  : tr(UNAVAILABLE)}
              </p>
              <p className={styles.meta}>
                L10 PPG:{" "}
                {awayForm10?.pointsPerGame != null
                  ? awayForm10.pointsPerGame.toFixed(2)
                  : tr(UNAVAILABLE)}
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
                  <strong>
                    <Link href={teamHubPath(side.teamId)}>{side.teamName}</Link>
                  </strong>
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
            <Empty tr={tr} />
          )}
        </Metric>

        <Metric
          title={tr("Squad status")}
          hint={tr("Injuries from Neon / API-Football when stored — no invented XI.")}
        >
          <div className={styles.twoCol}>
            <div>
              <strong>
                <Link href={teamHubPath(panel.homeTeamId)}>{panel.homeTeamName}</Link>
              </strong>
              {homeInj.length ? (
                <ul className={styles.list}>
                  {homeInj.slice(0, 6).map((row) => (
                    <li key={`${row.teamId}-${row.playerId}`}>
                      <Link href={playerHubPath(row.playerId)}>{row.playerName}</Link>
                      {row.injuryType ? ` · ${row.injuryType}` : ""} · {row.status}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty tr={tr} />
              )}
            </div>
            <div>
              <strong>
                <Link href={teamHubPath(panel.awayTeamId)}>{panel.awayTeamName}</Link>
              </strong>
              {awayInj.length ? (
                <ul className={styles.list}>
                  {awayInj.slice(0, 6).map((row) => (
                    <li key={`${row.teamId}-${row.playerId}`}>
                      <Link href={playerHubPath(row.playerId)}>{row.playerName}</Link>
                      {row.injuryType ? ` · ${row.injuryType}` : ""} · {row.status}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty tr={tr} />
              )}
            </div>
          </div>
        </Metric>

        <Metric
          title={tr("Rest")}
          hint={tr("Days since each team's previous finished match.")}
        >
          <div className={styles.twoCol}>
            <div>
              <strong>
                <Link href={teamHubPath(panel.homeTeamId)}>{panel.homeTeamName}</Link>
              </strong>
              <p className={styles.bigStat}>
                {panel.homeRestDays != null
                  ? `${panel.homeRestDays} ${tr("days")}`
                  : tr(UNAVAILABLE)}
              </p>
            </div>
            <div>
              <strong>
                <Link href={teamHubPath(panel.awayTeamId)}>{panel.awayTeamName}</Link>
              </strong>
              <p className={styles.bigStat}>
                {panel.awayRestDays != null
                  ? `${panel.awayRestDays} ${tr("days")}`
                  : tr(UNAVAILABLE)}
              </p>
            </div>
          </div>
        </Metric>

        <Metric
          title={tr("Weather & venue")}
          hint={tr("Open-Meteo forecast for the venue city near kickoff.")}
        >
          {panel.weather?.text ? (
            <p className={styles.meta}>{panel.weather.text}</p>
          ) : (
            <Empty tr={tr} />
          )}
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
                  λ ≈ {prediction.expectedHomeGoals.toFixed(2)} –{" "}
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
            <Empty tr={tr} />
          )}
        </Metric>
      </div>
    </section>
  );
}
