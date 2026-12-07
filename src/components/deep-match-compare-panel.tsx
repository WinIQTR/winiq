import Image from "next/image";
import Link from "next/link";

import type { DeepMatchCompare } from "@/lib/deep-match-compare-shared";
import { playerHubPath } from "@/lib/player-hub-shared";
import type { TeamHubXiSlot } from "@/lib/team-hub-shared";

import styles from "./deep-match-compare.module.css";

function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  return `${first.charAt(0)}. ${last}`;
}

function positionLabel(position: string, tr: (en: string) => string): string {
  switch (position) {
    case "GOALKEEPER":
      return tr("Goalkeeper");
    case "DEFENDER":
      return tr("Defender");
    case "MIDFIELDER":
      return tr("Midfielder");
    case "FORWARD":
      return tr("Forward");
    default:
      return tr("Unknown");
  }
}

function groupByPosition(starters: TeamHubXiSlot[]) {
  const order = ["FORWARD", "MIDFIELDER", "DEFENDER", "GOALKEEPER"] as const;
  return order
    .map((position) => ({
      position,
      players: starters.filter((s) => s.position === position),
    }))
    .filter((row) => row.players.length > 0);
}

function Pitch({
  title,
  starters,
  formation,
}: {
  title: string;
  starters: TeamHubXiSlot[];
  formation: string | null;
}) {
  const rows = groupByPosition(starters);
  return (
    <div className={styles.pitch}>
      <h3>
        {title}
        {formation ? ` · ${formation}` : ""}
      </h3>
      <div className={styles.rows}>
        {rows.map((row) => (
          <div className={styles.row} key={row.position}>
            {row.players.map((player) => (
              <Link
                key={player.playerId}
                className={styles.player}
                href={playerHubPath(player.playerId)}
              >
                <span className={styles.dot}>
                  {player.photoUrl ? (
                    <Image
                      src={player.photoUrl}
                      alt=""
                      width={34}
                      height={34}
                    />
                  ) : (
                    player.name.charAt(0)
                  )}
                </span>
                <small>
                  {shortName(player.name)}
                  {player.averageRating != null
                    ? ` · ${player.averageRating.toFixed(1)}`
                    : ""}
                </small>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DeepMatchComparePanel({
  compare,
  tr,
}: {
  compare: DeepMatchCompare;
  tr: (en: string) => string;
}) {
  if (!compare.active || !compare.home || !compare.away) return null;

  return (
    <section className={styles.panel} aria-label={tr("Deep compare")}>
      <div className={styles.head}>
        <span className={styles.badge}>{tr("Deep compare")}</span>
        <p className={styles.summary}>{compare.summaryEn}</p>
      </div>

      <div className={styles.scoreRow}>
        <div className={styles.side}>
          <strong>{compare.home.teamName}</strong>
          <span>
            {tr("Score")} {compare.home.teamScore}
            {compare.home.squadRating != null
              ? ` · ${tr("Squad rating")} ${compare.home.squadRating.toFixed(2)}`
              : ""}
          </span>
        </div>
        <div className={styles.vs}>
          {compare.scoreHome}–{compare.scoreAway}
        </div>
        <div className={styles.side} style={{ textAlign: "right" }}>
          <strong>{compare.away.teamName}</strong>
          <span>
            {tr("Score")} {compare.away.teamScore}
            {compare.away.squadRating != null
              ? ` · ${tr("Squad rating")} ${compare.away.squadRating.toFixed(2)}`
              : ""}
          </span>
        </div>
      </div>

      <div className={styles.pitches}>
        <Pitch
          title={compare.home.teamName}
          starters={compare.home.xi.starters}
          formation={compare.home.xi.formation}
        />
        <Pitch
          title={compare.away.teamName}
          starters={compare.away.xi.starters}
          formation={compare.away.xi.formation}
        />
      </div>

      <div className={styles.matchups}>
        {compare.matchups.map((row, index) => (
          <div
            className={styles.matchup}
            data-edge={row.edge}
            key={`${row.position}-${index}`}
          >
            <div>
              {row.home ? (
                <>
                  <strong>
                    <Link href={playerHubPath(row.home.playerId)}>
                      {row.home.name}
                    </Link>
                  </strong>
                  <small>
                    {positionLabel(row.position, tr)}
                    {row.home.rating != null
                      ? ` · ${row.home.rating.toFixed(2)}`
                      : ""}
                    {` · skill ${row.home.skill}`}
                    {row.home.physical != null
                      ? ` · phys ${row.home.physical}`
                      : ""}
                  </small>
                </>
              ) : (
                <strong>—</strong>
              )}
            </div>
            <div className={styles.mid}>
              {row.edge === "EVEN" ? "≈" : row.edge === "HOME" ? "◀" : "▶"}
            </div>
            <div style={{ textAlign: "right" }}>
              {row.away ? (
                <>
                  <strong>
                    <Link href={playerHubPath(row.away.playerId)}>
                      {row.away.name}
                    </Link>
                  </strong>
                  <small>
                    {positionLabel(row.position, tr)}
                    {row.away.rating != null
                      ? ` · ${row.away.rating.toFixed(2)}`
                      : ""}
                    {` · skill ${row.away.skill}`}
                    {row.away.physical != null
                      ? ` · phys ${row.away.physical}`
                      : ""}
                  </small>
                </>
              ) : (
                <strong>—</strong>
              )}
            </div>
          </div>
        ))}
      </div>

      {compare.reasons.length ? (
        <div className={styles.reasons}>
          {compare.reasons.map((reason) => (
            <span key={reason}>{reason}</span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
