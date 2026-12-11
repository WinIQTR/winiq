"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useLanguage } from "@/components/language-provider";
import {
  consecutiveConcededSeriesLabel,
  europeCupLabel,
  europeFollowBetTone,
  europeFollowBetToneLabel,
  europeFollowBetToneNote,
  europeImpactToneLabel,
  postEuropeResultLabel,
  postEuropeResultTitle,
  type EuropeCupCode,
  type EuropeCupContextBundle,
  type EuropeImpactTone,
  type PostEuropeLeagueResult,
  type PostEuropeLeagueRow,
  type PostEuropeMatchStatsSnapshot,
} from "@/lib/europe-cup-shared";

import styles from "./europe-league-follow-board.module.css";

export type EuropeLeagueFollowRow = Omit<
  PostEuropeLeagueRow,
  "europeKickoffAt" | "leagueKickoffAt"
> & {
  europeKickoffAt: string;
  leagueKickoffAt: string;
};

export type EuropeLeagueFollowDetailRow = EuropeLeagueFollowRow & {
  goalsScored: number;
  goalsConceded: number;
  conceded: boolean;
  domesticIndex: number;
  consecutiveConceded: number;
  impactTone: EuropeImpactTone;
  commentaryTr: string;
  commentaryEn: string;
  hasTeamStats: boolean;
  teamStats: PostEuropeMatchStatsSnapshot | null;
};

export type EuropeLeagueFollowTeamOption = {
  teamId: number;
  teamName: string;
  cups: string[];
};

export type EuropeLeagueFollowBoardProps = {
  seasonYear: number;
  summary: EuropeCupContextBundle["summary"];
  rows: EuropeLeagueFollowRow[];
  detailRows: EuropeLeagueFollowDetailRow[];
  teams: EuropeLeagueFollowTeamOption[];
  selectedTeamId: number | null;
  matchPathPrefix?: string;
};

type CupFilter = "ALL" | EuropeCupCode;
type ResultFilter = "ALL" | PostEuropeLeagueResult;
type ToneFilter = "ALL" | "dikkat" | "notr";

function formatDay(value: string, locale: "tr" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
  }).format(date);
}

function formatStats(
  stats: PostEuropeMatchStatsSnapshot,
  locale: "tr" | "en",
): string {
  const parts: string[] = [];
  if (stats.shots != null) {
    parts.push(
      locale === "tr"
        ? `Şut ${stats.shots}${stats.shotsOnTarget != null ? ` (${stats.shotsOnTarget} isabet)` : ""}`
        : `Shots ${stats.shots}${stats.shotsOnTarget != null ? ` (${stats.shotsOnTarget} on target)` : ""}`,
    );
  } else if (stats.shotsOnTarget != null) {
    parts.push(
      locale === "tr"
        ? `İsabetli ${stats.shotsOnTarget}`
        : `On target ${stats.shotsOnTarget}`,
    );
  }
  if (stats.possession != null) {
    parts.push(
      locale === "tr"
        ? `Top %${Math.round(stats.possession)}`
        : `Poss %${Math.round(stats.possession)}`,
    );
  }
  if (stats.expectedGoals != null) {
    parts.push(`xG ${stats.expectedGoals.toFixed(2)}`);
  }
  return parts.join(" · ");
}

export function EuropeLeagueFollowBoard({
  seasonYear,
  summary,
  rows,
  detailRows,
  teams,
  selectedTeamId,
  matchPathPrefix = "/member/matches",
}: EuropeLeagueFollowBoardProps) {
  const { locale, t } = useLanguage();
  const localeCode = locale === "tr" ? "tr" : "en";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cup, setCup] = useState<CupFilter>("ALL");
  const [result, setResult] = useState<ResultFilter>("ALL");
  const [tone, setTone] = useState<ToneFilter>("ALL");

  const selectedTeam =
    selectedTeamId == null
      ? null
      : (teams.find((team) => team.teamId === selectedTeamId) ?? null);

  const enriched = useMemo(
    () =>
      rows.map((row) => ({
        ...row,
        betTone: europeFollowBetTone(row.restDays),
      })),
    [rows],
  );

  const visible = useMemo(() => {
    return enriched.filter((row) => {
      if (cup !== "ALL" && row.cupCode !== cup) return false;
      if (result !== "ALL" && row.result !== result) return false;
      if (tone !== "ALL" && row.betTone !== tone) return false;
      return true;
    });
  }, [enriched, cup, result, tone]);

  const teamDetailRows = useMemo(() => {
    if (selectedTeamId == null) return [];
    return detailRows.filter((row) => row.teamId === selectedTeamId);
  }, [detailRows, selectedTeamId]);

  const detailGroups = useMemo(() => {
    const groups: {
      europeMatchId: number;
      cupCode: EuropeCupCode;
      europeOpponent: string;
      europeScoreLabel: string;
      europeKickoffAt: string;
      rows: EuropeLeagueFollowDetailRow[];
    }[] = [];
    const byEurope = new Map<number, (typeof groups)[number]>();
    for (const row of teamDetailRows) {
      let group = byEurope.get(row.europeMatchId);
      if (!group) {
        group = {
          europeMatchId: row.europeMatchId,
          cupCode: row.cupCode,
          europeOpponent: row.europeOpponent,
          europeScoreLabel: row.europeScoreLabel,
          europeKickoffAt: row.europeKickoffAt,
          rows: [],
        };
        byEurope.set(row.europeMatchId, group);
        groups.push(group);
      }
      group.rows.push(row);
    }
    return groups;
  }, [teamDetailRows]);

  const hitRate =
    summary.postEuropeSamples > 0
      ? Math.round((summary.wins / summary.postEuropeSamples) * 1000) / 10
      : null;

  const dikkatCount = enriched.filter((row) => row.betTone === "dikkat").length;

  function selectTeam(nextId: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!nextId) params.delete("team");
    else params.set("team", nextId);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="europe-follow-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>{t("Europe then league")}</p>
          <h1 id="europe-follow-title">{t("Europe → league follow-up")}</h1>
          <p>
            {t(
              "Pick a Europe-playing team to list every finished domestic league match after each UCL/UEL/UECL fixture (or after the season Europe return). Neon only. Honest TR notes — not tips.",
            )}
          </p>
        </div>
        <p className={styles.season}>
          {seasonYear} {localeCode === "tr" ? "sezonu" : "season"}
        </p>
      </section>

      <section className={styles.metrics} aria-label={t("Summary")}>
        <article>
          <span>{t("Teams in Europe")}</span>
          <strong>{summary.teamsInEurope}</strong>
        </article>
        <article>
          <span>{t("First-after samples")}</span>
          <strong>{summary.postEuropeSamples}</strong>
        </article>
        <article>
          <span>{t("All domestic after Europe")}</span>
          <strong>{summary.detailSamples}</strong>
        </article>
        <article>
          <span>{localeCode === "tr" ? "G / B / M" : "W / D / L"}</span>
          <strong>
            {summary.wins} / {summary.draws} / {summary.losses}
          </strong>
        </article>
        <article>
          <span>{t("Win rate")}</span>
          <strong>{hitRate === null ? "–" : `%${hitRate}`}</strong>
        </article>
        <article data-tone="dikkat">
          <span>{t("Caution tags")}</span>
          <strong>{dikkatCount}</strong>
        </article>
      </section>

      <p className={styles.honesty}>
        {t(
          "Etkiliyor / Etkilemiyor = short rest + result / concede streak observation. No invented edge. Match stats only when Neon has MatchTeamStatistic rows.",
        )}
      </p>

      <section className={styles.teamPick} aria-label={t("Select Europe team")}>
        <label className={styles.teamPickLabel} htmlFor="europe-follow-team">
          {t("Select Europe team")}
        </label>
        <select
          id="europe-follow-team"
          className={styles.teamSelect}
          value={selectedTeamId ?? ""}
          onChange={(event) => selectTeam(event.target.value)}
        >
          <option value="">
            {localeCode === "tr"
              ? "Takım seç — tüm lig maçları"
              : "Pick a team — all league matches"}
          </option>
          {teams.map((team) => (
            <option key={team.teamId} value={team.teamId}>
              {team.teamName}
              {team.cups.length > 0 ? ` · ${team.cups.join("/")}` : ""}
            </option>
          ))}
        </select>
        {selectedTeam ? (
          <p className={styles.teamPickHint}>
            {localeCode === "tr"
              ? `${selectedTeam.teamName}: her Avrupa maçından sonraki tüm sonuçlanmış iç lig maçları.`
              : `${selectedTeam.teamName}: every finished domestic match after each Europe fixture.`}
          </p>
        ) : (
          <p className={styles.teamPickHint}>
            {t(
              "Or browse the season list below: first domestic match after each Europe fixture.",
            )}
          </p>
        )}
      </section>

      {selectedTeam ? (
        detailGroups.length === 0 ? (
          <p className={styles.empty}>
            {t("No settled post-Europe league matches for this team yet.")}
          </p>
        ) : (
          <div className={styles.detailStack}>
            {detailGroups.map((group) => (
              <section
                className={styles.detailGroup}
                key={group.europeMatchId}
                aria-label={`${europeCupLabel(group.cupCode, localeCode)} vs ${group.europeOpponent}`}
              >
                <header className={styles.detailHead}>
                  <div className={styles.matchTop}>
                    <span className={styles.cup} data-cup={group.cupCode}>
                      {europeCupLabel(group.cupCode, localeCode)}
                    </span>
                    <strong>
                      vs {group.europeOpponent} · {group.europeScoreLabel}
                    </strong>
                  </div>
                  <span className={styles.meta}>
                    {formatDay(group.europeKickoffAt, localeCode)} ·{" "}
                    <Link href={`${matchPathPrefix}/${group.europeMatchId}`}>
                      {t("Europe match")}
                    </Link>
                  </span>
                </header>

                <div
                  className={styles.detailTable}
                  role="table"
                  aria-label={t("Domestic matches after Europe")}
                >
                  <div className={`${styles.detailRow} ${styles.detailHeadRow}`} role="row">
                    <span role="columnheader">{t("Kickoff")}</span>
                    <span role="columnheader">{t("League match")}</span>
                    <span role="columnheader">{t("Score")}</span>
                    <span role="columnheader">
                      {localeCode === "tr" ? "G/B/M" : "W/D/L"}
                    </span>
                    <span role="columnheader">{t("Rest")}</span>
                    <span role="columnheader">{t("Conceded")}</span>
                    <span role="columnheader">{t("Series")}</span>
                    <span role="columnheader">{t("Note")}</span>
                    <span role="columnheader">{t("Stats")}</span>
                  </div>
                  {group.rows.map((row) => {
                    const resultMark = postEuropeResultLabel(row.result, localeCode);
                    const resultTitle = postEuropeResultTitle(row.result, localeCode);
                    const impactLabel = europeImpactToneLabel(
                      row.impactTone,
                      localeCode,
                    );
                    const commentary =
                      localeCode === "tr" ? row.commentaryTr : row.commentaryEn;
                    const series = consecutiveConcededSeriesLabel(
                      row.consecutiveConceded,
                      localeCode,
                    );
                    const statsText =
                      row.hasTeamStats && row.teamStats
                        ? formatStats(row.teamStats, localeCode)
                        : null;
                    return (
                      <article
                        className={styles.detailRow}
                        data-result={row.result}
                        data-impact={row.impactTone}
                        key={`${row.europeMatchId}-${row.leagueMatchId}`}
                        role="row"
                      >
                        <span className={styles.kickDay}>
                          {formatDay(row.leagueKickoffAt, localeCode)}
                        </span>
                        <div className={styles.matchBlock}>
                          <span className={styles.opponent}>
                            vs {row.leagueOpponent}
                          </span>
                          <span className={styles.meta}>
                            {row.leagueName} · #{row.domesticIndex} ·{" "}
                            <Link href={`${matchPathPrefix}/${row.leagueMatchId}`}>
                              {t("Match detail")}
                            </Link>
                          </span>
                        </div>
                        <strong className={styles.score}>
                          {row.leagueScoreLabel}
                        </strong>
                        <span
                          className={styles.resultPill}
                          data-result={row.result}
                          title={resultTitle}
                        >
                          {resultMark}
                          <em>{resultTitle}</em>
                        </span>
                        <span className={styles.rest}>{row.restDays}g</span>
                        <span
                          className={styles.concededPill}
                          data-conceded={row.conceded}
                        >
                          {row.conceded
                            ? localeCode === "tr"
                              ? `Evet (${row.goalsConceded})`
                              : `Yes (${row.goalsConceded})`
                            : localeCode === "tr"
                              ? "Hayır"
                              : "No"}
                        </span>
                        <span className={styles.series}>{series}</span>
                        <span
                          className={styles.impactPill}
                          data-impact={row.impactTone}
                          title={commentary}
                        >
                          <strong>{impactLabel}</strong>
                          <em>{commentary}</em>
                        </span>
                        <span className={styles.statsCell}>
                          {statsText ? (
                            <>
                              <span>{statsText}</span>
                              <Link href={`${matchPathPrefix}/${row.leagueMatchId}`}>
                                {t("Full match")}
                              </Link>
                            </>
                          ) : (
                            <span className={styles.statsMissing}>
                              {t("No Neon team stats")}
                            </span>
                          )}
                        </span>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <>
          <section className={styles.controls} aria-label={t("Filters")}>
            <div className={styles.chipRow} role="group" aria-label={t("Cup filter")}>
              {(
                [
                  ["ALL", localeCode === "tr" ? "Tümü" : "All"],
                  ["UCL", europeCupLabel("UCL", localeCode)],
                  ["UEL", europeCupLabel("UEL", localeCode)],
                  ["UECL", europeCupLabel("UECL", localeCode)],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={styles.chip}
                  data-active={cup === id}
                  onClick={() => setCup(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div
              className={styles.chipRow}
              role="group"
              aria-label={t("Result filter")}
            >
              {(
                [
                  ["ALL", localeCode === "tr" ? "Sonuç" : "Result"],
                  ["W", postEuropeResultLabel("W", localeCode)],
                  ["D", postEuropeResultLabel("D", localeCode)],
                  ["L", postEuropeResultLabel("L", localeCode)],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={styles.chip}
                  data-active={result === id}
                  onClick={() => setResult(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div
              className={styles.chipRow}
              role="group"
              aria-label={t("Bet context filter")}
            >
              {(
                [
                  ["ALL", localeCode === "tr" ? "Bağlam" : "Context"],
                  ["dikkat", europeFollowBetToneLabel("dikkat", localeCode)],
                  ["notr", europeFollowBetToneLabel("notr", localeCode)],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={styles.chip}
                  data-active={tone === id}
                  onClick={() => setTone(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {visible.length === 0 ? (
            <p className={styles.empty}>
              {summary.postEuropeSamples === 0
                ? t("No settled post-Europe league matches for this season yet.")
                : t("No rows match these filters.")}
            </p>
          ) : (
            <div
              className={styles.table}
              role="table"
              aria-label={t("Europe → league list")}
            >
              <div className={`${styles.row} ${styles.head}`} role="row">
                <span role="columnheader">{t("Team")}</span>
                <span role="columnheader">{t("European cup match")}</span>
                <span role="columnheader">{t("Next league match")}</span>
                <span role="columnheader">{t("Score")}</span>
                <span role="columnheader">
                  {localeCode === "tr" ? "G/B/M" : "W/D/L"}
                </span>
                <span role="columnheader">{t("Rest")}</span>
                <span role="columnheader">{t("Bet context")}</span>
              </div>
              {visible.map((row) => {
                const resultMark = postEuropeResultLabel(row.result, localeCode);
                const resultTitle = postEuropeResultTitle(row.result, localeCode);
                const toneLabel = europeFollowBetToneLabel(row.betTone, localeCode);
                const toneNote = europeFollowBetToneNote(
                  row.betTone,
                  row.restDays,
                  localeCode,
                );
                return (
                  <article
                    className={styles.row}
                    data-result={row.result}
                    data-tone={row.betTone}
                    key={`${row.europeMatchId}-${row.teamId}`}
                    role="row"
                  >
                    <div className={styles.teamCell}>
                      <Link
                        className={styles.teamLink}
                        href={`${pathname}?team=${row.teamId}`}
                      >
                        {row.teamName}
                      </Link>
                    </div>
                    <div className={styles.matchBlock}>
                      <div className={styles.matchTop}>
                        <span className={styles.cup} data-cup={row.cupCode}>
                          {europeCupLabel(row.cupCode, localeCode)}
                        </span>
                        <span className={styles.opponent}>
                          vs {row.europeOpponent}
                        </span>
                      </div>
                      <span className={styles.meta}>
                        {formatDay(row.europeKickoffAt, localeCode)} ·{" "}
                        {row.europeScoreLabel} ·{" "}
                        <Link href={`${matchPathPrefix}/${row.europeMatchId}`}>
                          {t("Match")}
                        </Link>
                      </span>
                    </div>
                    <div className={styles.matchBlock}>
                      <span className={styles.opponent}>
                        vs {row.leagueOpponent}
                      </span>
                      <span className={styles.meta}>
                        {row.leagueName} ·{" "}
                        {formatDay(row.leagueKickoffAt, localeCode)} ·{" "}
                        <Link href={`${matchPathPrefix}/${row.leagueMatchId}`}>
                          {t("Match")}
                        </Link>
                      </span>
                    </div>
                    <strong className={styles.score}>{row.leagueScoreLabel}</strong>
                    <span
                      className={styles.resultPill}
                      data-result={row.result}
                      title={resultTitle}
                    >
                      {resultMark}
                      <em>{resultTitle}</em>
                    </span>
                    <span className={styles.rest}>{row.restDays}g</span>
                    <span
                      className={styles.tonePill}
                      data-tone={row.betTone}
                      title={toneNote}
                    >
                      {toneLabel}
                    </span>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
