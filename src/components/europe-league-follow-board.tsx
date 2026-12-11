"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useLanguage } from "@/components/language-provider";
import {
  europeCupLabel,
  europeFollowBetTone,
  europeFollowBetToneLabel,
  europeFollowBetToneNote,
  postEuropeResultLabel,
  postEuropeResultTitle,
  type EuropeCupCode,
  type EuropeCupContextBundle,
  type PostEuropeLeagueResult,
  type PostEuropeLeagueRow,
} from "@/lib/europe-cup-shared";

import styles from "./europe-league-follow-board.module.css";

export type EuropeLeagueFollowRow = Omit<
  PostEuropeLeagueRow,
  "europeKickoffAt" | "leagueKickoffAt"
> & {
  europeKickoffAt: string;
  leagueKickoffAt: string;
};

export type EuropeLeagueFollowBoardProps = {
  seasonYear: number;
  summary: EuropeCupContextBundle["summary"];
  rows: EuropeLeagueFollowRow[];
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

export function EuropeLeagueFollowBoard({
  seasonYear,
  summary,
  rows,
  matchPathPrefix = "/member/matches",
}: EuropeLeagueFollowBoardProps) {
  const { locale, t } = useLanguage();
  const localeCode = locale === "tr" ? "tr" : "en";
  const [cup, setCup] = useState<CupFilter>("ALL");
  const [result, setResult] = useState<ResultFilter>("ALL");
  const [tone, setTone] = useState<ToneFilter>("ALL");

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

  const hitRate =
    summary.postEuropeSamples > 0
      ? Math.round((summary.wins / summary.postEuropeSamples) * 1000) / 10
      : null;

  const dikkatCount = enriched.filter((row) => row.betTone === "dikkat").length;

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="europe-follow-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>{t("Europe then league")}</p>
          <h1 id="europe-follow-title">{t("Europe → first league match")}</h1>
          <p>
            {t(
              "Teams that played UCL/UEL/UECL: the first finished domestic league match after that Europe fixture. Neon / API-Football only. Dikkat / Nötr is schedule context — not a tip.",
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
          <span>{t("Sample matches")}</span>
          <strong>{summary.postEuropeSamples}</strong>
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
          "Dikkat = ≤3 rest days after Europe. Nötr = longer gap. No invented edge.",
        )}
      </p>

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
        <div className={styles.chipRow} role="group" aria-label={t("Result filter")}>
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
        <div className={styles.chipRow} role="group" aria-label={t("Bet context filter")}>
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
        <div className={styles.table} role="table" aria-label={t("Europe → league list")}>
          <div className={`${styles.row} ${styles.head}`} role="row">
            <span role="columnheader">{t("Team")}</span>
            <span role="columnheader">{t("European cup match")}</span>
            <span role="columnheader">{t("Next league match")}</span>
            <span role="columnheader">{t("Score")}</span>
            <span role="columnheader">{localeCode === "tr" ? "G/B/M" : "W/D/L"}</span>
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
                    href={`/member/teams/${row.teamId}`}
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
                  <span className={styles.opponent}>vs {row.leagueOpponent}</span>
                  <span className={styles.meta}>
                    {row.leagueName} · {formatDay(row.leagueKickoffAt, localeCode)} ·{" "}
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
    </div>
  );
}
