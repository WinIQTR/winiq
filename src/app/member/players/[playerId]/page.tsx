import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import { loadPlayerHub, type PlayerHubRadarAxis } from "@/lib/player-hub";
import { translateUiText } from "@/i18n/dictionaries";

import styles from "./player-hub.module.css";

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

function formatBirth(iso: string | null, locale: "tr" | "en") {
  if (!iso) return null;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function trendTone(type: string | undefined): "up" | "down" | undefined {
  if (!type) return undefined;
  if (type.includes("UP")) return "up";
  if (type.includes("DOWN")) return "down";
  return undefined;
}

function ratingTone(rating: number | null): "hi" | "lo" | undefined {
  if (rating == null) return undefined;
  if (rating >= 7.2) return "hi";
  if (rating <= 6.2) return "lo";
  return undefined;
}

function FormChart({
  series,
}: {
  series: Array<{ matchId: number; rating: number; kickoffAt: string }>;
}) {
  if (series.length < 2) return null;
  const w = 320;
  const h = 120;
  const padX = 12;
  const padY = 16;
  const min = Math.min(...series.map((s) => s.rating), 5);
  const max = Math.max(...series.map((s) => s.rating), 8);
  const span = Math.max(max - min, 0.5);
  const points = series.map((s, i) => {
    const x = padX + (i * (w - padX * 2)) / Math.max(series.length - 1, 1);
    const y = h - padY - ((s.rating - min) / span) * (h - padY * 2);
    return { x, y, rating: s.rating };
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

function StatsRadar({ axes, emptyLabel }: { axes: PlayerHubRadarAxis[]; emptyLabel: string }) {
  if (axes.length < 3) {
    return <p className={styles.empty}>{emptyLabel}</p>;
  }
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 96;
  const angleStep = (Math.PI * 2) / axes.length;

  const poly = axes
    .map((axis, i) => {
      const angle = -Math.PI / 2 + i * angleStep;
      const r = (axis.value / 100) * radius;
      return `${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`;
    })
    .join(" ");

  return (
    <div className={styles.radarWrap}>
      <svg className={styles.radar} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Radar">
        {[0.35, 0.65, 1].map((scale) => (
          <polygon
            key={scale}
            className={styles.radarAxis}
            fill="none"
            points={axes
              .map((_, i) => {
                const angle = -Math.PI / 2 + i * angleStep;
                const r = radius * scale;
                return `${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`;
              })
              .join(" ")}
          />
        ))}
        {axes.map((axis, i) => {
          const angle = -Math.PI / 2 + i * angleStep;
          const lx = cx + Math.cos(angle) * (radius + 22);
          const ly = cy + Math.sin(angle) * (radius + 22);
          return (
            <g key={axis.key}>
              <line
                className={styles.radarAxis}
                x1={cx}
                y1={cy}
                x2={cx + Math.cos(angle) * radius}
                y2={cy + Math.sin(angle) * radius}
              />
              <text className={styles.radarLabel} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle">
                {axis.labelEn}
              </text>
            </g>
          );
        })}
        <polygon className={styles.radarPoly} points={poly} />
      </svg>
    </div>
  );
}

export default async function MemberPlayerHubPage({
  params,
}: {
  params: Promise<{ playerId: string }>;
}) {
  const user = await requireMember();
  const locale = await readAppLocale();
  const tr = (en: string) => translateUiText(en, locale);

  const { playerId: raw } = await params;
  const playerId = Number.parseInt(raw, 10);
  if (!Number.isFinite(playerId) || playerId <= 0) notFound();

  const hub = await loadPlayerHub(playerId, { locale });
  if (!hub) notFound();

  const { profile, injury, season, form, recentMatches, radar, formSeries } = hub;
  const birth = formatBirth(profile.birthDate, locale);

  return (
    <main className={member.shell}>
      <MemberPortalHeader plan={user.plan} active="players" />
      <div className={member.page}>
        <nav className={styles.back}>
          <Link href="/member/professional?view=players">{`← ${tr("Player centre")}`}</Link>
        </nav>

        <header className={styles.hero}>
          {profile.photoUrl ? (
            <Image
              className={styles.photo}
              src={profile.photoUrl}
              alt=""
              width={72}
              height={72}
            />
          ) : (
            <div className={styles.photoFall} aria-hidden>
              {profile.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className={styles.heroMeta}>
            <p>{tr("Player hub")}</p>
            <h1>{profile.name}</h1>
            <span>
              {profile.flagUrl ? (
                <Image
                  className={styles.flag}
                  src={profile.flagUrl}
                  alt={profile.nationality ?? ""}
                  width={20}
                  height={14}
                />
              ) : null}
              {[profile.positionLabel, profile.nationality, profile.age != null ? `${profile.age}` : null]
                .filter(Boolean)
                .join(" · ") || tr("Profile from WinIQ database")}
              {profile.teamId && profile.teamName ? (
                <Link className={styles.teamLink} href={`/member/teams/${profile.teamId}`}>
                  {profile.teamLogoUrl ? (
                    <Image src={profile.teamLogoUrl} alt="" width={18} height={18} />
                  ) : null}
                  {profile.teamName}
                </Link>
              ) : null}
              {injury ? (
                <em className={styles.injuryBadge}>
                  {tr("OUT")}
                  {injury.injuryType ? ` · ${injury.injuryType}` : ` · ${injury.status}`}
                </em>
              ) : null}
            </span>
          </div>
          {profile.shirtNumber != null ? (
            <div className={styles.shirtBadge}>
              <strong>#{profile.shirtNumber}</strong>
              <small>{tr("Shirt")}</small>
            </div>
          ) : null}
        </header>

        <div className={styles.grid}>
          <section className={styles.panel}>
            <h2>{tr("Profile")}</h2>
            <div className={styles.kv}>
              <div>
                <span>{tr("Age")}</span>
                <strong>{profile.age ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Birth date")}</span>
                <strong>{birth ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Position")}</span>
                <strong>{profile.positionLabel ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Nationality")}</span>
                <strong>{profile.nationality ?? "—"}</strong>
              </div>
              <div>
                <span>{tr("Height / weight")}</span>
                <strong>
                  {profile.heightCm != null || profile.weightKg != null
                    ? `${profile.heightCm ?? "—"} cm / ${profile.weightKg ?? "—"} kg`
                    : "—"}
                </strong>
              </div>
              <div>
                <span>{tr("Team")}</span>
                <strong>
                  {profile.teamId && profile.teamName ? (
                    <Link href={`/member/teams/${profile.teamId}`}>{profile.teamName}</Link>
                  ) : (
                    "—"
                  )}
                </strong>
              </div>
              {profile.marketValueLabel ? (
                <div>
                  <span>{tr("Market value")}</span>
                  <strong>{profile.marketValueLabel}</strong>
                </div>
              ) : null}
              {injury ? (
                <div>
                  <span>{tr("Availability")}</span>
                  <strong>
                    {injury.injuryType ?? injury.status}
                  </strong>
                </div>
              ) : null}
            </div>
          </section>

          <section className={styles.panel}>
            <h2>{tr("Season stats")}</h2>
            {season ? (
              <div className={styles.seasonGrid}>
                <div>
                  <span>{tr("Apps / starts")}</span>
                  <strong>
                    {season.appearances} / {season.starts}
                  </strong>
                </div>
                <div>
                  <span>{tr("Minutes")}</span>
                  <strong>{season.minutes}</strong>
                </div>
                <div>
                  <span>{tr("Goals / assists")}</span>
                  <strong>
                    {season.goals} / {season.assists}
                  </strong>
                </div>
                <div>
                  <span>{tr("Rating")}</span>
                  <strong>{season.averageRating?.toFixed(2) ?? "—"}</strong>
                </div>
                <div>
                  <span>{tr("Shots / on target")}</span>
                  <strong>
                    {season.shots} / {season.shotsOnTarget}
                  </strong>
                </div>
                <div>
                  <span>{tr("Pass accuracy")}</span>
                  <strong>{season.passAccuracy != null ? `${season.passAccuracy}%` : "—"}</strong>
                </div>
                <div>
                  <span>{tr("Key passes")}</span>
                  <strong>{season.keyPasses}</strong>
                </div>
                <div>
                  <span>{tr("Cards Y/R")}</span>
                  <strong>
                    {season.yellowCards}/{season.redCards}
                  </strong>
                </div>
                {season.expectedGoals != null ? (
                  <div>
                    <span>xG</span>
                    <strong>{season.expectedGoals.toFixed(2)}</strong>
                  </div>
                ) : null}
                {season.expectedAssists != null ? (
                  <div>
                    <span>xA</span>
                    <strong>{season.expectedAssists.toFixed(2)}</strong>
                  </div>
                ) : null}
                <div>
                  <span>{tr("League")}</span>
                  <strong>
                    {season.leagueName} · {season.seasonYear}
                  </strong>
                </div>
              </div>
            ) : (
              <p className={styles.empty}>{tr("Season stats not available yet")}</p>
            )}
          </section>
        </div>

        <div className={styles.grid}>
          <section className={styles.panel}>
            <h2>{tr("Form chart")}</h2>
            {form ? (
              <>
                <div className={styles.formMeta}>
                  {form.formScore != null ? (
                    <span className={styles.formChip}>
                      {tr("Form score")}: {form.formScore}
                    </span>
                  ) : null}
                  <span className={styles.formChip} data-tone={trendTone(form.trend.type)}>
                    {form.trend.description}
                  </span>
                  <span className={styles.formChip}>
                    {tr("Last 5")}: {form.production.last5Goals}G {form.production.last5Assists}A ·{" "}
                    {form.production.last5Minutes}&apos;
                  </span>
                </div>
                {formSeries.length >= 2 ? (
                  <FormChart series={formSeries} />
                ) : (
                  <p className={styles.empty}>{tr("Form chart needs more rated matches")}</p>
                )}
              </>
            ) : (
              <p className={styles.empty}>{tr("Form data not available yet")}</p>
            )}
          </section>

          <section className={styles.panel}>
            <h2>{tr("Stats radar")}</h2>
            <StatsRadar
              axes={radar}
              emptyLabel={tr("Stats radar needs denser season samples")}
            />
          </section>
        </div>

        <section className={styles.matchesPanel}>
          <h2>{tr("Recent matches")}</h2>
          {recentMatches.length ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{tr("Date")}</th>
                    <th>{tr("Opponent")}</th>
                    <th>{tr("Min")}</th>
                    <th>{tr("Rating")}</th>
                    <th>G/A</th>
                    <th>{tr("Shots")}</th>
                    <th>{tr("Cards")}</th>
                    <th>{tr("Score")}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentMatches.map((row) => (
                    <tr key={row.matchId}>
                      <td>{formatKickoff(row.kickoffAt, locale)}</td>
                      <td>
                        <Link className={styles.opp} href={`/member/matches/${row.matchId}`}>
                          {row.opponentLogoUrl ? (
                            <Image src={row.opponentLogoUrl} alt="" width={20} height={20} />
                          ) : null}
                          <span>
                            {row.opponentName}{" "}
                            <span className={styles.ha}>
                              {row.homeAway === "HOME" ? tr("H") : tr("A")}
                              {row.starter ? ` · ${tr("XI")}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>{row.minutes}</td>
                      <td>
                        <span className={styles.rating} data-tone={ratingTone(row.rating)}>
                          {row.rating?.toFixed(2) ?? "—"}
                        </span>
                      </td>
                      <td>
                        {row.goals}/{row.assists}
                      </td>
                      <td>
                        {row.shots}/{row.shotsOnTarget}
                      </td>
                      <td>
                        {row.yellowCards}/{row.redCards}
                      </td>
                      <td>
                        {row.homeScore != null && row.awayScore != null
                          ? `${row.homeScore}–${row.awayScore}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.empty}>{tr("Recent match performances not available yet")}</p>
          )}
        </section>
      </div>
    </main>
  );
}
