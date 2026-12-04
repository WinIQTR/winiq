"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useLanguage } from "@/components/language-provider";
import { displayScore, statusChip } from "@/modules/golazo-scores/build-board";
import { formatKickoffLabel } from "@/modules/golazo-scores/istanbul-window";
import type {
  ScoresBoardModel,
  ScoresDateRange,
  ScoresSlateFilter,
} from "@/modules/golazo-scores/types";

import styles from "./member-scores-board.module.css";

const RANGES: Array<{ id: ScoresDateRange; en: string; tr: string }> = [
  { id: "today", en: "Today", tr: "Bugün" },
  { id: "tomorrow", en: "Tomorrow", tr: "Yarın" },
  { id: "days3", en: "Last 3 days", tr: "Son 3 gün" },
  { id: "days5", en: "Last 5 days", tr: "Son 5 gün" },
];

const SLATES: Array<{ id: ScoresSlateFilter; en: string; tr: string }> = [
  { id: "all", en: "All", tr: "Tümü" },
  { id: "live", en: "Live", tr: "Canlı" },
  { id: "scheduled", en: "Scheduled", tr: "Başlamadı" },
  { id: "finished", en: "Finished", tr: "Bitti" },
];

function TeamLogo({ src, name }: { src: string | null; name: string }) {
  if (src) {
    return <Image className={styles.logo} src={src} alt="" width={28} height={28} />;
  }
  return <span className={styles.logoFall}>{name.slice(0, 2).toUpperCase()}</span>;
}

function hrefFor(range: ScoresDateRange, slate: ScoresSlateFilter, league: string) {
  const params = new URLSearchParams();
  if (range !== "today") params.set("range", range);
  if (slate !== "all") params.set("slate", slate);
  if (league !== "ALL") params.set("league", league);
  const q = params.toString();
  return q ? `/member/scores?${q}` : "/member/scores";
}

export function MemberScoresBoard({ board }: { board: ScoresBoardModel }) {
  const { t, locale } = useLanguage();
  const [leagueTab, setLeagueTab] = useState("ALL");

  const leagueOptions = useMemo(
    () =>
      board.leagues.map((g) => ({
        key: g.leagueKey,
        name: g.leagueName,
        count: g.matches.length,
      })),
    [board.leagues],
  );

  const visible = useMemo(() => {
    if (leagueTab === "ALL") return board.leagues;
    return board.leagues.filter((g) => g.leagueKey === leagueTab);
  }, [board.leagues, leagueTab]);

  const emptyVisible = visible.every((g) => g.matches.length === 0);

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="scores-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow} data-no-translate>
            WINIQ · SCORES
          </p>
          <h1 id="scores-title">{t("Scores board")}</h1>
          <p>
            {t(
              "Neon fixtures for the selected Istanbul day range — live scores only when the poller wrote them. No invented scores.",
            )}
          </p>
        </div>
        <div className={styles.metrics}>
          <article>
            <span>{locale === "tr" ? "Tümü" : "All"}</span>
            <strong>{board.totals.all}</strong>
          </article>
          <article data-tone="live">
            <span>{locale === "tr" ? "Canlı" : "Live"}</span>
            <strong>{board.totals.live}</strong>
          </article>
          <article>
            <span>{t("Scores · scheduled")}</span>
            <strong>{board.totals.scheduled}</strong>
          </article>
          <article>
            <span>{t("Scores · finished")}</span>
            <strong>{board.totals.finished}</strong>
          </article>
        </div>
      </section>

      <section className={styles.controls} aria-label={t("Date range")}>
        <div className={styles.chipRow} role="tablist" aria-label={t("Date range")}>
          {RANGES.map((range) => (
            <Link
              key={range.id}
              href={hrefFor(range.id, board.slate, "ALL")}
              className={styles.chip}
              data-active={board.range === range.id ? "true" : undefined}
              role="tab"
              aria-selected={board.range === range.id}
            >
              {locale === "tr" ? range.tr : range.en}
            </Link>
          ))}
        </div>
        <div className={styles.chipRow} role="tablist" aria-label={t("Match slate")}>
          {SLATES.map((slate) => (
            <Link
              key={slate.id}
              href={hrefFor(board.range, slate.id, "ALL")}
              className={styles.chip}
              data-active={board.slate === slate.id ? "true" : undefined}
              role="tab"
              aria-selected={board.slate === slate.id}
            >
              {locale === "tr" ? slate.tr : slate.en}
              {slate.id === "live" ? ` · ${board.totals.live}` : null}
            </Link>
          ))}
        </div>
        <p className={styles.windowMeta}>
          {locale === "tr" ? board.dayLabelTr : board.dayLabelEn}
          {" · "}
          {board.fromDayKey}
          {" → "}
          {board.toDayKeyExclusive}
          {" · Europe/Istanbul"}
        </p>
      </section>

      <nav className={styles.leagueTabs} aria-label={t("League tabs")}>
        <button
          type="button"
          className={styles.leagueTab}
          data-active={leagueTab === "ALL" ? "true" : undefined}
          onClick={() => setLeagueTab("ALL")}
        >
          {locale === "tr" ? "Tüm ligler" : "All leagues"}
        </button>
        {leagueOptions.map((league) => (
          <button
            key={league.key}
            type="button"
            className={styles.leagueTab}
            data-active={leagueTab === league.key ? "true" : undefined}
            onClick={() => setLeagueTab(league.key)}
          >
            {league.name}
            <em>{league.count}</em>
          </button>
        ))}
      </nav>

      {board.empty || emptyVisible ? (
        <div className={styles.empty} role="status">
          <strong>{t("No matches in this slate")}</strong>
          <p>
            {board.empty
              ? locale === "tr"
                ? board.emptyReasonTr
                : board.emptyReasonEn
              : locale === "tr"
                ? "Bu lig sekmesinde maç yok — Tüm ligler’e dön."
                : "No matches in this league tab — switch back to All leagues."}
          </p>
        </div>
      ) : (
        <div className={styles.groups}>
          {visible.map((group) => (
            <section className={styles.group} key={group.leagueKey}>
              <header className={styles.groupHead}>
                <h2>{group.leagueName}</h2>
                <span>
                  {group.matches.length} {locale === "tr" ? "maç" : "matches"}
                </span>
              </header>
              <ul className={styles.list}>
                {group.matches.map((row) => (
                  <li key={row.matchId}>
                    <Link
                      className={styles.row}
                      href={`/member/matches/${row.matchId}`}
                      data-status={row.status}
                    >
                      <span className={styles.kickoff}>
                        {formatKickoffLabel(row.kickoffAt, locale)}
                      </span>
                      <div className={styles.matchup}>
                        <div className={styles.team}>
                          <TeamLogo src={row.homeTeamLogo} name={row.homeTeam} />
                          <strong>{row.homeTeam}</strong>
                        </div>
                        <span className={styles.score} data-live={row.status === "LIVE" ? "true" : undefined}>
                          {displayScore(row)}
                        </span>
                        <div className={styles.team}>
                          <TeamLogo src={row.awayTeamLogo} name={row.awayTeam} />
                          <strong>{row.awayTeam}</strong>
                        </div>
                      </div>
                      <span className={styles.status} data-status={row.status}>
                        {statusChip(row, locale)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
