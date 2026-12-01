"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { MatchFormTip } from "@/components/match-form-tip";
import { groupSpecialListByMatchOdds } from "@/lib/special-list-match-groups";
import {
  confidenceLabel,
  type SpecialListCandidate,
} from "@/lib/special-list-shared";

import styles from "./special-list-view.module.css";

/** Plain strings only — must stay RSC→client serializable (no functions). */
type AccordionLabels = {
  empty: string;
  betTypeCol: string;
  selectionCol: string;
  modelPrediction: string;
  odds: string;
  viewAnalysis: string;
  confVeryHigh: string;
  confHigh: string;
  confMedium: string;
  confLow: string;
  /** Use `{n}` placeholder, e.g. `+{n} more picks`. */
  showMorePicksTemplate: string;
  hideMorePicks: string;
};

type Props = {
  rows: SpecialListCandidate[];
  tipsByKey: Record<string, string | null>;
  /** Use `{id}` placeholder, e.g. `/member/matches/{id}`. */
  matchHrefTemplate: string;
  labels: AccordionLabels;
  locale: "tr" | "en";
};

function hrefForMatch(template: string, matchId: number): string {
  return template.replaceAll("{id}", String(matchId));
}

function morePicksLabel(template: string, n: number): string {
  return template.replaceAll("{n}", String(n));
}

/** RSC → client serialization turns Date into ISO string. */
function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function formatKickoff(value: Date | string, locale: "tr" | "en") {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(asDate(value));
}

function hydrateCandidate(item: SpecialListCandidate): SpecialListCandidate {
  return {
    ...item,
    prediction: {
      ...item.prediction,
      kickoffAt: asDate(item.prediction.kickoffAt as Date | string),
    },
  };
}

function TeamLogo({ src, name }: { src: string | null; name: string }) {
  if (src) {
    return <Image className={styles.logo} src={src} alt="" width={34} height={34} />;
  }
  return <span className={styles.logoFallback}>{name.slice(0, 2).toUpperCase()}</span>;
}

function IconBars() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 18V11M12 18V6M19 18v-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconChevron({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 0.15s ease" }}
    >
      <path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function rowKey(item: SpecialListCandidate) {
  return `${item.prediction.matchId}|${item.marketKey}|${item.selection}`;
}

function confText(
  level: ReturnType<typeof confidenceLabel>,
  labels: AccordionLabels,
) {
  if (level === "very-high") return labels.confVeryHigh;
  if (level === "high") return labels.confHigh;
  if (level === "medium") return labels.confMedium;
  return labels.confLow;
}

function PickRow({
  item,
  rank,
  tip,
  labels,
  locale,
  matchHrefTemplate,
  nested = false,
}: {
  item: SpecialListCandidate;
  rank: number | null;
  tip: string | null;
  labels: AccordionLabels;
  locale: "tr" | "en";
  matchHrefTemplate: string;
  nested?: boolean;
}) {
  const level = confidenceLabel(item.probability);
  const kickoff = asDate(item.prediction.kickoffAt as Date | string);
  const kick = formatKickoff(kickoff, locale);
  const probability =
    typeof item.probability === "number" && Number.isFinite(item.probability)
      ? item.probability
      : Number(item.probability);
  const fairOdds =
    typeof item.fairOdds === "number" && Number.isFinite(item.fairOdds)
      ? item.fairOdds
      : Number(item.fairOdds);
  return (
    <article className={styles.row} data-nested={nested ? "true" : undefined}>
      {rank != null ? <b className={styles.rank}>{rank}</b> : <span className={styles.rankSpacer} />}
      <div className={styles.meta}>
        <small>{item.prediction.leagueName}</small>
        <time dateTime={Number.isFinite(kickoff.getTime()) ? kickoff.toISOString() : undefined}>
          {kick}
        </time>
      </div>
      <div className={styles.teams}>
        <div className={styles.teamPair}>
          <TeamLogo src={item.prediction.homeTeamLogo} name={item.prediction.homeTeam} />
          <span className={styles.vs}>VS</span>
          <TeamLogo src={item.prediction.awayTeamLogo} name={item.prediction.awayTeam} />
        </div>
        <div className={styles.teamNames}>
          {item.prediction.homeTeam} · {item.prediction.awayTeam}
        </div>
      </div>
      <div className={styles.pick}>
        <span>{labels.betTypeCol}</span>
        <b>{item.marketLabel}</b>
        <span>{labels.selectionCol}</span>
        <strong>{item.selection}</strong>
      </div>
      <div className={styles.model}>
        <span>{labels.modelPrediction}</span>
        <strong>%{Number.isFinite(probability) ? probability.toFixed(1) : "—"}</strong>
        <span className={styles.conf} data-level={level}>
          <IconBars />
          {confText(level, labels)}
        </span>
      </div>
      <span className={`${styles.conf} ${styles.confMobile}`} data-level={level}>
        <IconBars />
        {confText(level, labels)}
      </span>
      <div className={styles.odds}>
        <span>{labels.odds}</span>
        <strong>{Number.isFinite(fairOdds) ? fairOdds.toFixed(2) : "—"}</strong>
      </div>
      <div className={styles.tipWrap}>
        <MatchFormTip tip={tip} />
      </div>
      <Link
        className={styles.analyze}
        href={hrefForMatch(matchHrefTemplate, item.prediction.matchId)}
      >
        {labels.viewAnalysis}
      </Link>
    </article>
  );
}

export function SpecialListMatchAccordion({
  rows,
  tipsByKey,
  matchHrefTemplate,
  labels,
  locale,
}: Props) {
  const hydratedRows = rows.map(hydrateCandidate);
  const groups = groupSpecialListByMatchOdds(hydratedRows);
  const [openIds, setOpenIds] = useState<Record<number, boolean>>({});

  if (!hydratedRows.length) {
    return <p className={styles.empty}>{labels.empty}</p>;
  }

  return (
    <div className={styles.list}>
      {groups.map((group, index) => {
        const open = Boolean(openIds[group.matchId]);
        const featuredKey = rowKey(group.featured);
        return (
          <div className={styles.matchGroup} key={group.matchId}>
            <PickRow
              item={group.featured}
              rank={index + 1}
              tip={tipsByKey[featuredKey] ?? null}
              labels={labels}
              locale={locale}
              matchHrefTemplate={matchHrefTemplate}
            />
            {group.rest.length ? (
              <>
                <button
                  type="button"
                  className={styles.moreToggle}
                  aria-expanded={open}
                  onClick={() =>
                    setOpenIds((prev) => ({
                      ...prev,
                      [group.matchId]: !prev[group.matchId],
                    }))
                  }
                >
                  <IconChevron open={open} />
                  {open
                    ? labels.hideMorePicks
                    : morePicksLabel(labels.showMorePicksTemplate, group.rest.length)}
                </button>
                {open ? (
                  <div className={styles.moreList}>
                    {group.rest.map((item) => (
                      <PickRow
                        key={rowKey(item)}
                        item={item}
                        rank={null}
                        tip={tipsByKey[rowKey(item)] ?? null}
                        labels={labels}
                        locale={locale}
                        matchHrefTemplate={matchHrefTemplate}
                        nested
                      />
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
