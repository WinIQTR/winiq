"use client";

import { useLanguage } from "@/components/language-provider";
import {
  europeCupLabel,
  type EuropeCupContextBundle,
  type PostEuropeLeagueRow,
} from "@/lib/europe-cup-shared";

import styles from "./europe-post-league-panel.module.css";

type EuropePostLeaguePanelProps = {
  bundle: EuropeCupContextBundle;
  limit?: number;
};

function formatDay(value: Date | string, locale: string) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
  }).format(date);
}

function resultCopy(result: PostEuropeLeagueRow["result"], locale: "tr" | "en") {
  if (result === "W") {
    return {
      label: locale === "tr" ? "Galibiyet" : "Win",
      mark: "✓",
    };
  }
  if (result === "D") {
    return {
      label: locale === "tr" ? "Beraberlik" : "Draw",
      mark: "=",
    };
  }
  return {
    label: locale === "tr" ? "Mağlubiyet" : "Loss",
    mark: "×",
  };
}

export function EuropePostLeaguePanel({
  bundle,
  limit = 24,
}: EuropePostLeaguePanelProps) {
  const { locale } = useLanguage();
  const localeCode = locale === "tr" ? "tr" : "en";
  const rows = bundle.postEuropeRows.slice(0, limit);
  const { summary } = bundle;

  if (summary.teamsInEurope === 0) return null;

  const hitRate =
    summary.postEuropeSamples > 0
      ? Math.round((summary.wins / summary.postEuropeSamples) * 1000) / 10
      : null;

  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            <span aria-hidden="true">🏆</span>
            {locale === "tr" ? "AVRUPA KUPASI BAĞLAMI" : "EUROPE CUP CONTEXT"}
          </p>
          <h2>
            {locale === "tr"
              ? "Avrupa sonrası lig performansı"
              : "Post-Europe league performance"}
          </h2>
          <p className={styles.subtitle}>
            {locale === "tr"
              ? `${bundle.seasonYear} sezonu · Avrupa kupası maçından hemen sonraki iç lig maçı özeti. ŞL=Şampiyonlar, AL=Avrupa, KL=Konferans.`
              : `${bundle.seasonYear} season · domestic league match right after a European cup fixture. UCL / UEL / UECL.`}
          </p>
        </div>
      </header>

      <div className={styles.stats}>
        <div className={styles.statCard}>
          <span className={styles.statIcon} aria-hidden="true">👥</span>
          <span>{locale === "tr" ? "Avrupa’da takım" : "Teams in Europe"}</span>
          <strong>{summary.teamsInEurope}</strong>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon} aria-hidden="true">📋</span>
          <span>{locale === "tr" ? "Örnek maç sayısı" : "Sample matches"}</span>
          <strong>{summary.postEuropeSamples}</strong>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon} aria-hidden="true">⚖</span>
          <span>{locale === "tr" ? "G / B / M" : "W / D / L"}</span>
          <strong>
            {summary.wins} / {summary.draws} / {summary.losses}
          </strong>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon} aria-hidden="true">📈</span>
          <span>{locale === "tr" ? "Galibiyet oranı" : "Win rate"}</span>
          <strong>{hitRate === null ? "–" : `%${hitRate}`}</strong>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className={styles.empty}>
          {locale === "tr"
            ? "Bu sezon için Avrupa sonrası sonuçlanmış lig maçı henüz yok."
            : "No settled post-Europe league matches for this season yet."}
        </p>
      ) : (
        <div className={styles.table}>
          <div className={`${styles.row} ${styles.head}`}>
            <span>{locale === "tr" ? "Takım" : "Team"}</span>
            <span>{locale === "tr" ? "Avrupa kupası maçı" : "European cup match"}</span>
            <span>{locale === "tr" ? "Sonraki lig maçı" : "Next league match"}</span>
            <span>{locale === "tr" ? "Dinlenme" : "Rest"}</span>
            <span>{locale === "tr" ? "Lig sonucu" : "League result"}</span>
          </div>
          {rows.map((row) => {
            const result = resultCopy(row.result, localeCode);
            return (
              <div
                className={styles.row}
                data-result={row.result}
                key={`${row.europeMatchId}-${row.teamId}`}
              >
                <strong className={styles.teamName}>{row.teamName}</strong>
                <div className={styles.matchBlock}>
                  <div className={styles.matchTop}>
                    <span className={styles.cup} data-cup={row.cupCode}>
                      {europeCupLabel(row.cupCode, localeCode)}
                    </span>
                    <span className={styles.opponent}>vs {row.europeOpponent}</span>
                  </div>
                  <span className={styles.meta}>
                    {formatDay(row.europeKickoffAt, localeCode)} · {row.europeScoreLabel}
                  </span>
                </div>
                <div className={styles.matchBlock}>
                  <span className={styles.opponent}>vs {row.leagueOpponent}</span>
                  <span className={styles.meta}>
                    {row.leagueName} · {formatDay(row.leagueKickoffAt, localeCode)} ·{" "}
                    {row.leagueScoreLabel}
                  </span>
                </div>
                <span className={styles.rest}>{row.restDays}g</span>
                <span className={styles.resultPill} data-result={row.result}>
                  <span aria-hidden="true">{result.mark}</span>
                  {result.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
