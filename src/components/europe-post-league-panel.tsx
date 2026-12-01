"use client";

import { useLanguage } from "@/components/language-provider";
import {
  europeCupLabel,
  type EuropeCupContextBundle,
  type PostEuropeLeagueRow,
} from "@/lib/europe-cup-context";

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

function resultLabel(result: PostEuropeLeagueRow["result"], locale: "tr" | "en") {
  if (result === "W") return locale === "tr" ? "G" : "W";
  if (result === "D") return locale === "tr" ? "B" : "D";
  return locale === "tr" ? "M" : "L";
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
            {locale === "tr" ? "AVRUPA KUPASI BAĞLAMI" : "EUROPE CUP CONTEXT"}
          </p>
          <h2>
            {locale === "tr"
              ? "Avrupa sonrası lig performansı"
              : "Post-Europe league performance"}
          </h2>
          <p className={styles.subtitle}>
            {locale === "tr"
              ? `${bundle.seasonYear} sezonu · Avrupa maçından hemen sonraki iç lig maçı (G/B/M). Rozetler: ŞL=Şampiyonlar, AL=Avrupa, KL=Konferans.`
              : `${bundle.seasonYear} season · domestic league match right after a European fixture (W/D/L). Badges: UCL / UEL / UECL.`}
          </p>
        </div>
        <div className={styles.stats}>
          <div>
            <span>{locale === "tr" ? "Avrupa’da takım" : "Teams in Europe"}</span>
            <strong>{summary.teamsInEurope}</strong>
          </div>
          <div>
            <span>{locale === "tr" ? "Örnek" : "Samples"}</span>
            <strong>{summary.postEuropeSamples}</strong>
          </div>
          <div>
            <span>{locale === "tr" ? "G / B / M" : "W / D / L"}</span>
            <strong>
              {summary.wins}/{summary.draws}/{summary.losses}
            </strong>
          </div>
          <div>
            <span>{locale === "tr" ? "Galibiyet %" : "Win %"}</span>
            <strong>{hitRate === null ? "–" : `%${hitRate}`}</strong>
          </div>
        </div>
      </header>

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
            <span>{locale === "tr" ? "Kupa" : "Cup"}</span>
            <span>{locale === "tr" ? "Avrupa" : "Europe"}</span>
            <span>{locale === "tr" ? "Sonraki lig" : "Next league"}</span>
            <span>{locale === "tr" ? "Dinlenme" : "Rest"}</span>
            <span>{locale === "tr" ? "Sonuç" : "Result"}</span>
          </div>
          {rows.map((row) => (
            <div className={styles.row} key={`${row.europeMatchId}-${row.teamId}`}>
              <strong>{row.teamName}</strong>
              <span className={styles.cup} data-cup={row.cupCode}>
                {europeCupLabel(row.cupCode, localeCode)}
              </span>
              <span>
                vs {row.europeOpponent}
                <small>
                  {formatDay(row.europeKickoffAt, localeCode)} · {row.europeScoreLabel}
                </small>
              </span>
              <span>
                vs {row.leagueOpponent}
                <small>
                  {row.leagueName} · {formatDay(row.leagueKickoffAt, localeCode)} ·{" "}
                  {row.leagueScoreLabel}
                </small>
              </span>
              <span>{row.restDays}g</span>
              <b data-result={row.result}>{resultLabel(row.result, localeCode)}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
