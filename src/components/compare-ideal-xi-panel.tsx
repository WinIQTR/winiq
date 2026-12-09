"use client";

import Image from "next/image";
import Link from "next/link";

import {
  groupXiByPitchRows,
  type CompareFormTrend,
  type CompareIdealXiBundle,
  type CompareIdealXiPlayer,
  type CompareIdealXiSide,
} from "@/lib/compare-ideal-xi-shared";
import { playerHubPath } from "@/lib/player-hub-shared";

import styles from "./compare-ideal-xi-panel.module.css";

function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  return `${first.charAt(0)}. ${last}`;
}

function FormArrow({
  trend,
  t,
}: {
  trend: CompareFormTrend;
  t: (en: string) => string;
}) {
  if (trend === "up") {
    return (
      <span className={styles.arrow} data-tone="up" title={t("Form rising")}>
        ▲
      </span>
    );
  }
  if (trend === "down") {
    return (
      <span className={styles.arrow} data-tone="down" title={t("Form falling")}>
        ▼
      </span>
    );
  }
  if (trend === "steady") {
    return (
      <span className={styles.arrow} data-tone="steady" title={t("Form steady")}>
        ▶
      </span>
    );
  }
  return <span className={styles.arrowEmpty} aria-hidden />;
}

function PlayerChip({
  player,
  t,
}: {
  player: CompareIdealXiPlayer;
  t: (en: string) => string;
}) {
  return (
    <Link
      className={styles.player}
      href={playerHubPath(player.playerId)}
      data-star={player.star ? "true" : "false"}
      title={
        player.star
          ? t("Star player: rating 7.50+ or 10+ goal contributions")
          : undefined
      }
    >
      <span className={styles.dot} data-star={player.star ? "true" : "false"}>
        {player.photoUrl ? (
          <Image src={player.photoUrl} alt="" width={36} height={36} />
        ) : (
          player.name.charAt(0)
        )}
      </span>
      <span className={styles.meta}>
        <strong>
          {player.shirtNumber != null ? `#${player.shirtNumber} ` : ""}
          {shortName(player.name)}
        </strong>
        <small>
          {player.averageRating != null ? (
            <em className={styles.rating}>{player.averageRating.toFixed(2)}</em>
          ) : (
            <em className={styles.ratingEmpty}>—</em>
          )}
          <FormArrow trend={player.formTrend} t={t} />
          {player.injured ? <span className={styles.out}>{t("OUT")}</span> : null}
        </small>
      </span>
    </Link>
  );
}

function Pitch({
  side,
  t,
}: {
  side: CompareIdealXiSide;
  t: (en: string) => string;
}) {
  if (side.starters.length < 8) {
    return (
      <div className={styles.pitch} data-empty="true">
        <h3>{side.teamName}</h3>
        <p className={styles.empty}>{t("No lineup data for this team yet.")}</p>
      </div>
    );
  }

  const sourceLabel =
    side.source === "lineup"
      ? `${t("From lineup")}${side.formation ? ` · ${side.formation}` : ""}`
      : t("Season Ideal XI");

  const rows = groupXiByPitchRows(side.starters);

  return (
    <div className={styles.pitch}>
      <header className={styles.pitchHead}>
        <h3>{side.teamName}</h3>
        <span>{sourceLabel}</span>
      </header>
      <div className={styles.rows}>
        {rows.map((row) => (
          <div className={styles.row} key={row.position}>
            {row.players.map((player) => (
              <PlayerChip key={player.playerId} player={player} t={t} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CompareIdealXiPanel({
  idealXi,
  t,
}: {
  idealXi: CompareIdealXiBundle | null;
  t: (en: string) => string;
}) {
  return (
    <section className={styles.panel} aria-label={t("Probable starting XI")}>
      <div className={styles.head}>
        <h2>{t("Probable starting XI")}</h2>
        <p>{t("Ratings and form from Neon / API-Football only.")}</p>
      </div>

      {!idealXi || !idealXi.hasData ? (
        <p className={styles.emptyBlock}>
          {t("No Ideal XI data for these teams yet.")}
        </p>
      ) : (
        <div className={styles.pitches}>
          <Pitch side={idealXi.home} t={t} />
          <Pitch side={idealXi.away} t={t} />
        </div>
      )}

      <p className={styles.legend}>
        <span data-tone="up">▲ {t("Form rising")}</span>
        <span data-tone="down">▼ {t("Form falling")}</span>
        <span data-tone="star">★ {t("Star player")}</span>
      </p>
    </section>
  );
}
