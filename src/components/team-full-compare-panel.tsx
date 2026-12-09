"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";

import { CompareIdealXiPanel } from "@/components/compare-ideal-xi-panel";
import { useLanguage } from "@/components/language-provider";
import {
  betterSide,
  formatCompareValue,
  type TeamFullCompare,
  type TeamFullCompareMetric,
} from "@/lib/team-full-compare-shared";
import { teamHubPath } from "@/lib/team-hub-shared";

import styles from "./team-full-compare-panel.module.css";

function TeamMark({
  src,
  name,
  size = 40,
}: {
  src: string | null;
  name: string;
  size?: number;
}) {
  if (src) {
    return (
      <Image
        className={styles.logo}
        src={src}
        alt=""
        width={size}
        height={size}
        unoptimized
      />
    );
  }
  return (
    <span
      className={styles.logoFall}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function MetricRow({
  metric,
  t,
}: {
  metric: TeamFullCompareMetric;
  t: (source: string) => string;
}) {
  const winner = betterSide(metric.home, metric.away, metric.better);
  const homeText = formatCompareValue(
    metric.home,
    metric.homeDisplay,
    metric.digits ?? 1,
    metric.suffix ?? "",
  );
  const awayText = formatCompareValue(
    metric.away,
    metric.awayDisplay,
    metric.digits ?? 1,
    metric.suffix ?? "",
  );

  return (
    <div className={styles.row}>
      <span className={styles.label}>{t(metric.labelEn)}</span>
      <strong
        className={styles.value}
        data-better={winner === "home" ? "true" : winner === "even" ? "even" : "false"}
      >
        {homeText}
      </strong>
      <strong
        className={styles.value}
        data-better={winner === "away" ? "true" : winner === "even" ? "even" : "false"}
        data-side="away"
      >
        {awayText}
      </strong>
    </div>
  );
}

export function TeamFullComparePanel({
  compare,
}: {
  compare: TeamFullCompare;
}) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const onShare = useCallback(async () => {
    try {
      const url =
        typeof window !== "undefined" ? window.location.href : "";
      if (!url || !navigator.clipboard?.writeText) return;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* stub share — ignore */
    }
  }, []);

  const metaBits = [
    compare.home.leagueName,
    compare.home.seasonYear != null ? String(compare.home.seasonYear) : null,
  ].filter(Boolean);

  return (
    <section className={styles.panel} aria-label={t("Team Comparison")}>
      <header className={styles.head}>
        <div className={styles.headCopy}>
          <p className={styles.kicker}>{t("Team Comparison")}</p>
          {metaBits.length ? (
            <p className={styles.meta}>{metaBits.join(" · ")}</p>
          ) : null}
        </div>
        <div className={styles.headActions}>
          <button type="button" className={styles.share} onClick={onShare}>
            {copied ? t("Link copied") : t("Copy link")}
          </button>
        </div>
      </header>

      <div className={styles.teams}>
        <div className={styles.team}>
          <TeamMark src={compare.home.logoUrl} name={compare.home.teamName} />
          <Link href={teamHubPath(compare.home.teamId)}>
            <strong>{compare.home.teamName}</strong>
          </Link>
          <span>{t("Home")}</span>
        </div>
        <span className={styles.vs} aria-hidden>
          VS
        </span>
        <div className={styles.team} data-side="away">
          <TeamMark src={compare.away.logoUrl} name={compare.away.teamName} />
          <Link href={teamHubPath(compare.away.teamId)}>
            <strong>{compare.away.teamName}</strong>
          </Link>
          <span>{t("Away")}</span>
        </div>
      </div>

      <CompareIdealXiPanel idealXi={compare.idealXi} t={t} />

      {!compare.hasData ? (
        <p className={styles.empty}>
          {t("No comparable Neon stats for these teams yet.")}
        </p>
      ) : (
        <div className={styles.sections}>
          {compare.sections.map((section) => (
            <article className={styles.section} key={section.id}>
              <h2>{t(section.labelEn)}</h2>
              <div className={styles.gridHead} aria-hidden>
                <span />
                <span>{compare.home.teamName}</span>
                <span>{compare.away.teamName}</span>
              </div>
              {section.metrics.map((metric) => (
                <MetricRow key={metric.key} metric={metric} t={t} />
              ))}
            </article>
          ))}
        </div>
      )}

      <p className={styles.footnote}>
        {t("Better values highlighted. Lower is better for conceded goals and cards.")}
      </p>
    </section>
  );
}
