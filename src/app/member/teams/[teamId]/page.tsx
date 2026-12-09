import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { PlayerCardIdentity } from "@/components/player-card-identity";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import { playerHubPath } from "@/lib/player-hub-shared";
import { TeamKnowledgePoolPanel } from "@/components/team-knowledge-pool-panel";
import {
  loadTeamHub,
  type TeamHubFormPoint,
  type TeamHubSquadPlayer,
  type TeamHubXiBundle,
} from "@/lib/team-hub";
import { loadTeamKnowledgePool } from "@/lib/team-knowledge-pool";
import { formatStreakFact } from "@/lib/team-streak-facts-shared";
import { translateUiText } from "@/i18n/dictionaries";

import styles from "./team-hub.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatKickoff(iso: string, locale: "tr" | "en") {
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function resultTone(result: "G" | "B" | "M" | null) {
  if (result === "G") return "pos";
  if (result === "M") return "neg";
  if (result === "B") return "mid";
  return undefined;
}

function overTone(flag: "Ü" | "A" | null) {
  if (flag === "Ü") return "pos";
  if (flag === "A") return "neg";
  return undefined;
}

function bttsTone(flag: "Var" | "Yok" | null) {
  if (flag === "Var") return "pos";
  if (flag === "Yok") return "neg";
  return undefined;
}

function positionLabel(position: string, tr: (s: string) => string) {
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

function FormChart({ series }: { series: TeamHubFormPoint[] }) {
  const rated = series.filter((s) => s.avgRating != null);
  if (rated.length < 2) return null;
  const w = 320;
  const h = 120;
  const padX = 12;
  const padY = 16;
  const values = rated.map((s) => s.avgRating as number);
  const min = Math.min(...values, 5);
  const max = Math.max(...values, 8);
  const span = Math.max(max - min, 0.5);
  const points = rated.map((s, i) => {
    const x = padX + (i * (w - padX * 2)) / Math.max(rated.length - 1, 1);
    const y = h - padY - (((s.avgRating as number) - min) / span) * (h - padY * 2);
    return { x, y, rating: s.avgRating as number };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${padX},${h - padY} ${line} ${points[points.length - 1]!.x},${h - padY}`;

  return (
    <div className={styles.chartWrap}>
      <svg className={styles.chart} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Form">
        <polygon className={styles.chartArea} points={area} />
        <polyline className={styles.chartLine} points={line} />
        {points.map((p) => (
          <circle key={`${p.x}-${p.y}`} className={styles.chartDot} cx={p.x} cy={p.y} r={3.5} />
        ))}
      </svg>
    </div>
  );
}

function XiList({
  title,
  xi,
  kind,
  tr,
}: {
  title: string;
  xi: TeamHubXiBundle;
  kind: "starters" | "bench";
  tr: (s: string) => string;
}) {
  const rows = kind === "starters" ? xi.starters : xi.bench;
  if (!rows.length) {
    return (
      <section className={styles.panel}>
        <h2>{title}</h2>
        <p className={styles.empty}>{tr("No lineup data for this team yet.")}</p>
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <h2>{title}</h2>
        <span>
          {kind === "starters"
            ? xi.source === "lineup"
              ? `${tr("From lineup")}${xi.formation ? ` · ${xi.formation}` : ""}`
              : tr("Season Ideal XI")
            : `${rows.length}`}
        </span>
      </div>
      <ul className={styles.xiList}>
        {rows.map((row) => (
          <li key={`${kind}-${row.playerId}`}>
            <Link className={styles.xiPlayer} href={playerHubPath(row.playerId)}>
              {row.photoUrl ? (
                <Image src={row.photoUrl} alt="" width={36} height={36} />
              ) : (
                <span className={styles.xiFall}>{row.name.charAt(0)}</span>
              )}
              <span className={styles.xiMeta}>
                <strong>
                  {row.shirtNumber != null ? `#${row.shirtNumber} ` : ""}
                  {row.name}
                </strong>
                <small>
                  {positionLabel(row.position, tr)}
                  {row.averageRating != null
                    ? ` · ${row.averageRating.toFixed(2)}`
                    : ""}
                  {row.captain ? ` · ${tr("Captain")}` : ""}
                </small>
              </span>
              {row.injured ? (
                <em className={styles.injChip}>{tr("OUT")}</em>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BlockIcon({ kind }: { kind: "play" | "attack" | "duel" | "other" }) {
  if (kind === "play") {
    return (
      <svg className={styles.blockIcon} viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (kind === "attack") {
    return (
      <svg className={styles.blockIcon} viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "duel") {
    return (
      <svg className={styles.blockIcon} viewBox="0 0 24 24" aria-hidden>
        <circle cx="9" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="16" cy="8" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M4 19c1.2-3 3.2-4.5 5-4.5S12.8 16 14 19M13 14.5c1.1-.4 2.3-.5 3.5 0 .9.4 1.7 1.3 2.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className={styles.blockIcon} viewBox="0 0 24 24" aria-hidden>
      <rect x="5" y="4" width="14" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 9h8M8 13h8M8 17h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function SquadStatBlock({
  title,
  kind,
  rows,
}: {
  title: string;
  kind: "play" | "attack" | "duel" | "other";
  rows: Array<{ label: string; value: string }>;
}) {
  return (
    <div className={styles.squadBlock}>
      <header>
        <BlockIcon kind={kind} />
        <strong>{title}</strong>
      </header>
      {rows.map((row) => (
        <div key={row.label}>
          <span>{row.label}</span>
          <b>{row.value}</b>
        </div>
      ))}
    </div>
  );
}

function SquadCard({
  player,
  locale,
}: {
  player: TeamHubSquadPlayer;
  locale: "tr" | "en";
}) {
  const ratingHi = (player.averageRating ?? 0) >= 7.5;
  return (
    <Link
      className={`${styles.squadCard} ${player.star ? styles.squadStar : ""}`}
      href={playerHubPath(player.playerId)}
    >
      <div className={styles.squadCardHead}>
        <PlayerCardIdentity
          name={player.name}
          photoUrl={player.photoUrl}
          star={player.star}
          injury={player.injured}
          locale={locale}
          source={{
            nationality: player.nationality,
            position: player.position,
            detailedPosition: player.detailedPosition,
            marketValue: player.marketValue,
            marketValueCurrency: player.marketValueCurrency,
            country: player.country,
          }}
        />
        <strong className={styles.squadGa}>
          {player.goals} gol · {player.assists} asist
        </strong>
        <em
          className={styles.ratingBadge}
          data-hi={ratingHi ? "true" : undefined}
          title="Rating"
        >
          {player.averageRating != null ? player.averageRating.toFixed(2) : "—"}
        </em>
      </div>
      <div className={styles.squadBlocks}>
        <SquadStatBlock
          title="Oynama"
          kind="play"
          rows={[
            {
              label: "Maç / ilk 11",
              value: `${player.appearances} / ${player.starts}`,
            },
            { label: "Dakika", value: String(player.minutes) },
          ]}
        />
        <SquadStatBlock
          title="Hücum"
          kind="attack"
          rows={[
            {
              label: "Şut / isabet",
              value: `${player.shots} / ${player.shotsOnTarget}`,
            },
            {
              label: "Pas / isabet %",
              value: `${player.passes} / ${
                player.passAccuracy != null ? `${Math.round(player.passAccuracy)}%` : "—"
              }`,
            },
            { label: "Kilit pas", value: String(player.keyPasses) },
          ]}
        />
        <SquadStatBlock
          title="Mücadele"
          kind="duel"
          rows={[
            {
              label: "Dribbling",
              value: `${player.successfulDribbles} / ${player.dribbleAttempts}`,
            },
            {
              label: "İkili mücadele",
              value: `${player.duelsWon} / ${player.duels}`,
            },
          ]}
        />
        <SquadStatBlock
          title="Diğer"
          kind="other"
          rows={[
            {
              label: "Kart (S / K)",
              value: `${player.yellowCards} / ${player.redCards}`,
            },
            {
              label: "Boy / kilo",
              value: `${player.heightCm ?? "—"} / ${player.weightKg ?? "—"}`,
            },
          ]}
        />
      </div>
    </Link>
  );
}

export default async function MemberTeamHubPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const user = await requireMember();
  const locale = await readAppLocale();
  const tr = (en: string) => translateUiText(en, locale);

  const { teamId: raw } = await params;
  const teamId = Number.parseInt(raw, 10);
  if (!Number.isFinite(teamId) || teamId <= 0) notFound();

  const hub = await loadTeamHub(teamId);
  if (!hub) notFound();

  const nextOpponentId =
    hub.matches.find((m) => m.result == null)?.opponentId ??
    hub.matches[0]?.opponentId ??
    null;
  const knowledgePool = await loadTeamKnowledgePool({
    teamId,
    opponentId: nextOpponentId,
  }).catch(() => null);

  const {
    profile,
    standing,
    matches,
    streakFacts,
    xi,
    injuries,
    performance,
    playStyle,
    skill,
    formSeries,
    squad,
  } = hub;
  const venueLine = [profile.venueName, profile.venueCity]
    .filter(Boolean)
    .join(" · ");

  const formStrip = formSeries.slice(-5);

  return (
    <main className={member.shell}>
      <MemberPortalHeader plan={user.plan} active="fixtures" />
      <div className={member.page}>
        <nav className={styles.back}>
          <Link href="/member">{`← ${tr("Member home")}`}</Link>
        </nav>

        <header className={styles.hero}>
          {profile.logoUrl ? (
            <Image
              className={styles.logo}
              src={profile.logoUrl}
              alt=""
              width={64}
              height={64}
            />
          ) : (
            <div className={styles.logoFall}>{profile.name.charAt(0)}</div>
          )}
          <div className={styles.heroMeta}>
            <p>{tr("Team hub")}</p>
            <h1>{profile.name}</h1>
            <span>
              {[profile.countryName, profile.founded ? String(profile.founded) : null, venueLine]
                .filter(Boolean)
                .join(" · ") || tr("Profile from WinIQ database")}
            </span>
            {skill ? (
              <span className={styles.skillLine}>
                {tr("Squad rating")}: <b>{skill.rating.toFixed(2)}</b>
                <small>
                  {" "}
                  · {tr(skill.sourceEn)} · n={skill.sampleSize}
                </small>
              </span>
            ) : null}
          </div>
          {standing ? (
            <div className={styles.rankBadge}>
              <strong>#{standing.rank}</strong>
              <small>
                {standing.leagueName} · {standing.points} {tr("Pts")}
              </small>
            </div>
          ) : null}
        </header>

        {/* Visual priority — mockup: Kadro ve sezon performansı */}
        <section className={styles.squadPanel} aria-label={tr("Squad and season performance")}>
          <header className={styles.squadHead}>
            <div>
              <h2>{tr("Squad and season performance")}</h2>
              <p>
                ★ {tr("Star player: rating 7.50+ or 10+ goal contributions")}
              </p>
            </div>
            <strong className={styles.squadCount}>
              {squad.length} {tr("players")}
            </strong>
          </header>

          <div className={styles.abbrevBar} role="note">
            <b>{tr("Abbreviations")}</b>
            <span>
              <em>Maç / ilk 11</em> · {tr("Apps / starts")}
            </span>
            <span>
              <em>Şut / isabet</em> · {tr("Shots / on target")}
            </span>
            <span>
              <em>Pas / isabet</em> · {tr("Pass accuracy")}
            </span>
            <span>
              <em>Kart (S / K)</em> · {tr("Cards Y/R")}
            </span>
            <span>
              <em>—</em> · {tr("No data")}
            </span>
          </div>

          {squad.length === 0 ? (
            <p className={styles.empty}>{tr("Season stats not available yet")}</p>
          ) : (
            <div className={styles.squadGrid}>
              {squad.map((player) => (
                <SquadCard key={player.playerId} player={player} locale={locale} />
              ))}
            </div>
          )}
        </section>

        <div className={styles.grid}>
          <section className={styles.panel}>
            <h2>{tr("Profile")}</h2>
            <div className={styles.kv}>
              <div>
                <span>{tr("Stadium")}</span>
                <strong>{profile.venueName ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("City")}</span>
                <strong>{profile.venueCity ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Capacity")}</span>
                <strong>
                  {profile.venueCapacity?.toLocaleString(
                    locale === "tr" ? "tr-TR" : "en-GB",
                  ) ?? "—"}
                </strong>
              </div>
              <div>
                <span>{tr("Surface")}</span>
                <strong>{profile.venueSurface ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Founded")}</span>
                <strong>{profile.founded ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Coach")}</span>
                <strong>
                  {profile.coachName ?? tr("Not synced yet")}
                </strong>
              </div>
            </div>
          </section>

          <section className={styles.panel}>
            <h2>{tr("Standings")}</h2>
            {standing ? (
              <div className={styles.standingRow}>
                <div>
                  <span>#</span>
                  <strong>{standing.rank}</strong>
                </div>
                <div>
                  <span>{tr("Pld")}</span>
                  <strong>{standing.played}</strong>
                </div>
                <div>
                  <span>G</span>
                  <strong>{standing.won}</strong>
                </div>
                <div>
                  <span>B</span>
                  <strong>{standing.drawn}</strong>
                </div>
                <div>
                  <span>M</span>
                  <strong>{standing.lost}</strong>
                </div>
                <div>
                  <span>AG/YG</span>
                  <strong>
                    {standing.goalsFor}/{standing.goalsAgainst}
                  </strong>
                </div>
                <div>
                  <span>AV</span>
                  <strong>
                    {standing.goalDiff > 0 ? "+" : ""}
                    {standing.goalDiff}
                  </strong>
                </div>
                <div>
                  <span>{tr("Pts")}</span>
                  <strong>{standing.points}</strong>
                </div>
              </div>
            ) : (
              <p className={styles.empty}>{tr("No standings row for this season yet.")}</p>
            )}
          </section>
        </div>

        {knowledgePool ? (
          <TeamKnowledgePoolPanel pool={knowledgePool} t={tr} />
        ) : null}

        <div className={styles.grid}>
          <section className={styles.panel}>
            <h2>{tr("Team performance")}</h2>
            {performance ? (
              <div className={styles.kv}>
                {performance.form ? (
                  <div>
                    <span>{tr("Form")}</span>
                    <strong>{performance.form}</strong>
                  </div>
                ) : null}
                <div>
                  <span>{tr("Played")}</span>
                  <strong>{performance.played ?? "—"}</strong>
                </div>
                <div>
                  <span>{tr("Record")}</span>
                  <strong>
                    {[performance.won, performance.drawn, performance.lost]
                      .map((v) => (v == null ? "—" : v))
                      .join(" / ")}
                  </strong>
                </div>
                <div>
                  <span>GF / GA</span>
                  <strong>
                    {performance.goalsFor ?? "—"} / {performance.goalsAgainst ?? "—"}
                  </strong>
                </div>
                <div>
                  <span>{tr("Clean sheets")}</span>
                  <strong>{performance.cleanSheet ?? "—"}</strong>
                </div>
                <div>
                  <span>{tr("Failed to score")}</span>
                  <strong>{performance.failedToScore ?? "—"}</strong>
                </div>
                <div>
                  <span>{tr("Avg possession")}</span>
                  <strong>
                    {performance.avgPossession != null
                      ? `${performance.avgPossession.toFixed(1)}%`
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>{tr("Avg shots / SoT")}</span>
                  <strong>
                    {performance.avgShots != null
                      ? performance.avgShots.toFixed(1)
                      : "—"}
                    {" / "}
                    {performance.avgShotsOnTarget != null
                      ? performance.avgShotsOnTarget.toFixed(1)
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>{tr("Avg corners")}</span>
                  <strong>
                    {performance.avgCorners != null
                      ? performance.avgCorners.toFixed(1)
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>xG</span>
                  <strong>
                    {performance.avgXg != null
                      ? performance.avgXg.toFixed(2)
                      : "—"}
                  </strong>
                </div>
                {performance.avgFouls != null ? (
                  <div>
                    <span>{tr("Avg fouls")}</span>
                    <strong>{performance.avgFouls.toFixed(1)}</strong>
                  </div>
                ) : null}
                {performance.avgOffsides != null ? (
                  <div>
                    <span>{tr("Avg offsides")}</span>
                    <strong>{performance.avgOffsides.toFixed(1)}</strong>
                  </div>
                ) : null}
                {performance.avgYellowCards != null ||
                performance.avgRedCards != null ? (
                  <div>
                    <span>{tr("Avg cards Y/R")}</span>
                    <strong>
                      {performance.avgYellowCards != null
                        ? performance.avgYellowCards.toFixed(1)
                        : "—"}
                      {" / "}
                      {performance.avgRedCards != null
                        ? performance.avgRedCards.toFixed(1)
                        : "—"}
                    </strong>
                  </div>
                ) : null}
                <div>
                  <span>{tr("Squad players (season)")}</span>
                  <strong>{performance.squadPlayerCount}</strong>
                </div>
                <div>
                  <span>{tr("Squad goals / assists")}</span>
                  <strong>
                    {performance.squadGoals} / {performance.squadAssists}
                  </strong>
                </div>
                <div>
                  <span>{tr("Squad minutes")}</span>
                  <strong>{performance.squadMinutes}</strong>
                </div>
                <div>
                  <span>{tr("Squad avg rating")}</span>
                  <strong>
                    {performance.squadAvgRating != null
                      ? performance.squadAvgRating.toFixed(2)
                      : "—"}
                  </strong>
                </div>
                {performance.fineFields.map((field) => (
                  <div key={field.key}>
                    <span>{tr(field.labelEn)}</span>
                    <strong>{field.value}</strong>
                  </div>
                ))}
                {performance.matchStatSamples > 0 ? (
                  <div>
                    <span>{tr("Match stat samples")}</span>
                    <strong>{performance.matchStatSamples}</strong>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className={styles.empty}>{tr("Performance stats not available yet.")}</p>
            )}
            {playStyle ? (
              <p className={styles.styleBanner} data-style={playStyle.labelEn}>
                <strong>{tr("Play style")}: {tr(playStyle.labelEn)}</strong>
                <span>{playStyle.reasonEn}</span>
              </p>
            ) : null}
          </section>

          <section className={styles.panel}>
            <h2>{tr("Form chart")}</h2>
            {formStrip.length ? (
              <div className={styles.formStrip} aria-label={tr("Last 5")}>
                {formStrip.map((point) => (
                  <i
                    key={point.matchId}
                    className={styles.formDot}
                    data-result={point.result}
                    title={
                      point.avgRating != null
                        ? point.avgRating.toFixed(2)
                        : undefined
                    }
                  >
                    {point.result}
                  </i>
                ))}
              </div>
            ) : (
              <p className={styles.empty}>{tr("Form data not available yet")}</p>
            )}
            <FormChart series={formSeries} />
            {formSeries.filter((s) => s.avgRating != null).length < 2 ? (
              <p className={styles.empty}>{tr("Form chart needs more rated matches")}</p>
            ) : null}
          </section>
        </div>

        {streakFacts.length ? (
          <section className={styles.facts} aria-label={tr("Series notes")}>
            {streakFacts.map((fact) => (
              <span className={styles.fact} key={`${fact.kind}-${fact.sourceEn}-${fact.sampleSize}`}>
                {formatStreakFact(fact, tr)}
              </span>
            ))}
          </section>
        ) : null}

        <div className={styles.grid}>
          {xi ? (
            <>
              <XiList title={tr("Ideal XI")} xi={xi} kind="starters" tr={tr} />
              <XiList title={tr("Bench")} xi={xi} kind="bench" tr={tr} />
            </>
          ) : (
            <section className={styles.panel}>
              <h2>{tr("Ideal XI")}</h2>
              <p className={styles.empty}>{tr("No lineup data for this team yet.")}</p>
            </section>
          )}
        </div>

        <section className={styles.panel}>
          <h2>{tr("Injuries")}</h2>
          {injuries.length === 0 ? (
            <p className={styles.empty}>{tr("No active injuries stored for this team.")}</p>
          ) : (
            <ul className={styles.injuryList}>
              {injuries.map((row) => (
                <li key={`${row.playerId}-${row.status}`}>
                  <Link href={playerHubPath(row.playerId)} className={styles.injuryRow}>
                    {row.photoUrl ? (
                      <Image src={row.photoUrl} alt="" width={32} height={32} />
                    ) : (
                      <span className={styles.xiFall}>{row.playerName.charAt(0)}</span>
                    )}
                    <span>
                      <strong>{row.playerName}</strong>
                      <small>
                        {tr("OUT")}
                        {row.injuryType ? ` · ${row.injuryType}` : ""}
                        {` · ${row.status}`}
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.matchesPanel}>
          <h2>{tr("Matches")}</h2>
          {matches.length === 0 ? (
            <p className={styles.empty}>{tr("No fixtures for this team in the active season.")}</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{tr("Date")}</th>
                    <th>{tr("Opponent")}</th>
                    <th>{tr("Score")}</th>
                    <th>{tr("IY")}</th>
                    <th>{tr("2.5AÜ")}</th>
                    <th>{tr("KG")}</th>
                    <th>{tr("Result")}</th>
                    <th>{tr("Competition")}</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((m) => {
                    const score =
                      m.homeScore != null && m.awayScore != null
                        ? `${m.homeScore}-${m.awayScore}`
                        : "—";
                    return (
                      <tr key={m.id}>
                        <td>{formatKickoff(m.kickoffAt, locale)}</td>
                        <td>
                          <span className={styles.opp}>
                            {m.opponentLogoUrl ? (
                              <Image
                                src={m.opponentLogoUrl}
                                alt=""
                                width={22}
                                height={22}
                              />
                            ) : null}
                            <Link href={`/member/teams/${m.opponentId}`}>
                              {m.opponentName}{" "}
                              <span className={styles.ha}>
                                ({m.isHome ? tr("H") : tr("A")})
                              </span>
                            </Link>
                            <Link className={styles.matchLink} href={`/member/matches/${m.id}`}>
                              {tr("Match")}
                            </Link>
                          </span>
                        </td>
                        <td className={styles.score}>{score}</td>
                        <td>
                          <span className={styles.flag}>{m.iy ?? "—"}</span>
                        </td>
                        <td>
                          <span
                            className={styles.flag}
                            data-tone={overTone(m.over25)}
                          >
                            {m.over25 ?? "—"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={styles.flag}
                            data-tone={bttsTone(m.btts)}
                          >
                            {m.btts ?? "—"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={styles.flag}
                            data-tone={resultTone(m.result)}
                          >
                            {m.result ?? "—"}
                          </span>
                        </td>
                        <td>{m.leagueName}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
