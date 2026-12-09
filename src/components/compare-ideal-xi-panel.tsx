"use client";

import Image from "next/image";
import Link from "next/link";

import {
  assignPitchRoles,
  groupXiByHorizontalColumns,
  type CompareFormTrend,
  type CompareIdealXiBundle,
  type CompareIdealXiPlayer,
  type CompareIdealXiSide,
  type PitchRoleLabel,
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
  return null;
}

function PlayerCard({
  player,
  role,
  t,
}: {
  player: CompareIdealXiPlayer;
  role: PitchRoleLabel;
  t: (en: string) => string;
}) {
  const roleAbbrev = t(role.abbrev);
  const roleFull = t(role.fullEn);
  const titleParts = [
    roleFull,
    player.star
      ? t("Star player: rating 7.50+ or 10+ goal contributions")
      : null,
    player.isReplacement && player.replacedInjuredName
      ? `${t("Replaces injured")}: ${player.replacedInjuredName}`
      : null,
    player.injured ? t("Injured / missing") : null,
  ].filter(Boolean);

  return (
    <Link
      className={styles.player}
      href={playerHubPath(player.playerId)}
      data-star={player.star ? "true" : "false"}
      data-injured={player.injured ? "true" : "false"}
      data-replacement={player.isReplacement ? "true" : "false"}
      data-role={role.abbrev}
      title={titleParts.join(" · ")}
    >
      <span className={styles.avatarWrap}>
        <span className={styles.avatar} data-star={player.star ? "true" : "false"}>
          {player.photoUrl ? (
            <Image src={player.photoUrl} alt="" width={40} height={40} />
          ) : (
            player.name.charAt(0)
          )}
        </span>
        {player.averageRating != null ? (
          <em className={styles.ratingPill}>{player.averageRating.toFixed(2)}</em>
        ) : null}
        <FormArrow trend={player.formTrend} t={t} />
      </span>
      <span className={styles.posBadge} aria-label={roleFull}>
        {roleAbbrev}
      </span>
      <strong className={styles.playerName}>
        {player.shirtNumber != null ? `#${player.shirtNumber} ` : ""}
        {shortName(player.name)}
      </strong>
      {player.injured ? (
        <span className={styles.out}>{t("Injured / missing")}</span>
      ) : null}
    </Link>
  );
}

function SideBlock({
  side,
  sideLabel,
  t,
}: {
  side: CompareIdealXiSide;
  sideLabel: string;
  t: (en: string) => string;
}) {
  const empty = side.starters.length < 8;

  const sourceLabel = empty
    ? null
    : side.source === "lineup"
      ? `${t("From lineup")}${side.formation ? ` · ${side.formation}` : ""}`
      : `${t("Season Ideal XI")}${side.formation ? ` · ${side.formation}` : ""}`;

  const columns = empty
    ? []
    : assignPitchRoles(
        groupXiByHorizontalColumns(side.starters, side.formation),
      );

  return (
    <article className={styles.block} data-empty={empty ? "true" : "false"}>
      <aside className={styles.sidebar}>
        <div className={styles.teamMark}>
          {side.logoUrl ? (
            <Image
              className={styles.teamLogo}
              src={side.logoUrl}
              alt=""
              width={44}
              height={44}
              unoptimized
            />
          ) : (
            <span className={styles.teamLogoFall} aria-hidden>
              {side.teamName.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>
        <div className={styles.teamCopy}>
          <span className={styles.sideTag}>{sideLabel}</span>
          <h3>{side.teamName}</h3>
          {sourceLabel ? <p>{sourceLabel}</p> : null}
        </div>
      </aside>

      <div className={styles.pitch} aria-label={`${side.teamName} XI`}>
        {empty ? (
          <p className={styles.empty}>{t("Squad data not found")}</p>
        ) : (
          <>
            <div className={styles.pitchMarks} aria-hidden>
              <span className={styles.halfway} />
              <span className={styles.centerCircle} />
              <span className={styles.boxLeft} />
              <span className={styles.boxRight} />
            </div>
            <div className={styles.columns}>
              {columns.map((col) => (
                <div className={styles.column} key={`col-${col.index}`}>
                  {col.players.map((player, slotIndex) => (
                    <PlayerCard
                      key={player.playerId}
                      player={player}
                      role={
                        col.roles[slotIndex] ?? {
                          abbrev: "MF",
                          fullEn: "Midfielder",
                        }
                      }
                      t={t}
                    />
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </article>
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

      {!idealXi ? (
        <p className={styles.emptyBlock}>{t("Squad data not found")}</p>
      ) : (
        <div className={styles.stack}>
          <SideBlock side={idealXi.home} sideLabel={t("Home")} t={t} />
          <SideBlock side={idealXi.away} sideLabel={t("Away")} t={t} />
        </div>
      )}

      <p className={styles.legend}>
        <span data-tone="up">▲ {t("Form rising")}</span>
        <span data-tone="down">▼ {t("Form falling")}</span>
        <span data-tone="star">★ {t("Star player")}</span>
        <span data-tone="out">{t("Injured / missing")}</span>
      </p>
    </section>
  );
}
