import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";

import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import { loadPlayerHub, type PlayerHubRadarAxis } from "@/lib/player-hub";
import type { PlayerHubInjury, PlayerHubSeasonStat } from "@/lib/player-hub";
import {
  FORM_CHART_MIN_MATCHES,
  FORM_TREND_MIN_MATCHES,
  lastFiveRecord,
  lastFiveSummaryKind,
  shortPlayerName,
} from "@/lib/player-hub-shared";
import type { PlayerFormResult } from "@/modules/player-form-engine";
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

function formatPct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function ratingTone(rating: number | null): "hi" | "lo" | undefined {
  if (rating == null) return undefined;
  if (rating >= 7.2) return "hi";
  if (rating <= 6.2) return "lo";
  return undefined;
}

function availabilityLabel(
  injury: PlayerHubInjury,
  tr: (en: string) => string,
): string {
  const type = injury.injuryType?.trim() ?? "";
  if (/question|doubt/i.test(type) || injury.status === "DOUBTFUL") {
    const raw = type || "Questionable";
    return `${tr("Questionable")} (${raw})`;
  }
  if (injury.status === "RECOVERING") return tr("Recovering");
  if (type) return type;
  if (injury.status === "INJURED") return tr("Injured");
  return injury.status;
}

function formVerdict(
  form: PlayerFormResult | null,
  options: {
    ratedChartPoints: number;
    seasonAppearances: number;
    tr: (en: string) => string;
  },
): { tone: "up" | "flat" | "down" | "none"; label: string } {
  const { ratedChartPoints, seasonAppearances, tr } = options;
  const rated = Math.max(form?.samples.totalRatedMatches ?? 0, ratedChartPoints);

  if (rated >= FORM_TREND_MIN_MATCHES && form && form.trend.type !== "INSUFFICIENT_DATA") {
    if (form.trend.type === "UP" || form.trend.type === "STRONG_UP") {
      return { tone: "up", label: tr("Form rising") };
    }
    if (form.trend.type === "DOWN" || form.trend.type === "STRONG_DOWN") {
      return { tone: "down", label: tr("Form falling") };
    }
    return { tone: "flat", label: tr("Form steady") };
  }

  if (rated >= FORM_CHART_MIN_MATCHES) {
    return {
      tone: "flat",
      label: tr("Form sample building — need 6 rated matches for trend"),
    };
  }

  if (seasonAppearances > 0) {
    return {
      tone: "none",
      label: tr("Season apps exist but match-level ratings are missing"),
    };
  }

  return { tone: "none", label: tr("Not enough data to rate form") };
}

function LineIcon({ kind }: { kind: "ball" | "star" | "clock" | "target" | "pass" | "key" | "card" | "chart" | "stadium" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === "ball") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="8" {...common} />
        <path d="M12 4.2 14.2 9h4.2l-3.4 2.6 1.3 4.2L12 13.8 7.7 15.8l1.3-4.2L5.6 9h4.2L12 4.2Z" {...common} />
      </svg>
    );
  }
  if (kind === "star") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="m12 3.5 2.2 4.6 5 .7-3.6 3.5.9 5.1L12 15.8 7.5 17.4l.9-5.1L4.8 8.8l5-.7L12 3.5Z" {...common} />
      </svg>
    );
  }
  if (kind === "clock") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="8" {...common} />
        <path d="M12 8v4.2l2.6 1.6" {...common} />
      </svg>
    );
  }
  if (kind === "target") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="8" {...common} />
        <circle cx="12" cy="12" r="4" {...common} />
        <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (kind === "pass") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="8" {...common} />
        <path d="M8 13.5 10.8 16 16 9" {...common} />
      </svg>
    );
  }
  if (kind === "key") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <circle cx="9" cy="14" r="3.2" {...common} />
        <path d="M11.6 12.2 19 5.2M16.2 7.2l2.2 2.2M14.2 9.2l2 2" {...common} />
      </svg>
    );
  }
  if (kind === "card") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <rect x="7" y="3.5" width="10" height="17" rx="1.5" {...common} />
      </svg>
    );
  }
  if (kind === "stadium") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M4 10.5 12 6l8 4.5" {...common} />
        <path d="M6 11.2V18h12v-6.8" {...common} />
        <path d="M9 18v-3.2h6V18" {...common} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4 16.5 8.2 12l3 2.4L16 8.5 20 11" {...common} />
      <path d="M4 19h16" {...common} />
      <circle cx="17.5" cy="6.5" r="3.2" {...common} />
      <path d="m16 7.8 3.2-3.2" {...common} />
    </svg>
  );
}

function FormChart({
  series,
}: {
  series: Array<{ matchId: number; rating: number; kickoffAt: string }>;
}) {
  if (series.length < FORM_CHART_MIN_MATCHES) return null;
  const w = 360;
  const h = 132;
  const padX = 14;
  const padY = 16;
  const min = Math.min(...series.map((s) => s.rating), 5);
  const max = Math.max(...series.map((s) => s.rating), 8);
  const span = Math.max(max - min, 0.5);
  const points = series.map((s, i) => {
    const x = padX + (i * (w - padX * 2)) / Math.max(series.length - 1, 1);
    const y = h - padY - ((s.rating - min) / span) * (h - padY * 2);
    return { x, y, rating: s.rating, matchId: s.matchId };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${padX},${h - padY} ${line} ${points[points.length - 1]!.x},${h - padY}`;

  return (
    <div className={styles.chartWrap}>
      <svg className={styles.chart} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Form">
        <polygon className={styles.chartArea} points={area} />
        <polyline className={styles.chartLine} points={line} />
        {points.map((p) => (
          <circle key={p.matchId} className={styles.chartDot} cx={p.x} cy={p.y} r={3.5} />
        ))}
      </svg>
    </div>
  );
}

function StatsRadar({
  axes,
  emptyLabel,
}: {
  axes: PlayerHubRadarAxis[];
  emptyLabel: string;
}) {
  if (axes.length < 3) {
    return (
      <div className={styles.emptyState}>
        <span className={styles.emptyIcon}>
          <LineIcon kind="target" />
        </span>
        <p>{emptyLabel}</p>
      </div>
    );
  }
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 86;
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
          const lx = cx + Math.cos(angle) * (radius + 26);
          const ly = cy + Math.sin(angle) * (radius + 20);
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

function EmptyState({ icon, title, detail }: { icon: "chart" | "stadium" | "target"; title: string; detail?: string }) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon}>
        <LineIcon kind={icon} />
      </span>
      <p>{title}</p>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
}

function HighlightCard({
  icon,
  label,
  value,
}: {
  icon: "ball" | "star" | "clock";
  label: string;
  value: string;
}) {
  return (
    <article className={styles.highlight}>
      <span className={styles.hiIcon}>
        <LineIcon kind={icon} />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function seasonRows(season: PlayerHubSeasonStat, tr: (en: string) => string) {
  const rows: Array<{ label: string; value: string }> = [
    { label: tr("Apps / starts"), value: `${season.appearances} / ${season.starts}` },
    { label: tr("Minutes"), value: String(season.minutes) },
    { label: tr("Goals / assists"), value: `${season.goals} / ${season.assists}` },
    { label: tr("Rating"), value: season.averageRating?.toFixed(2) ?? "—" },
    { label: tr("Shots / on target"), value: `${season.shots} / ${season.shotsOnTarget}` },
    { label: tr("Pass accuracy"), value: formatPct(season.passAccuracy) },
    { label: tr("Key passes"), value: String(season.keyPasses) },
    { label: tr("Cards Y/R"), value: `${season.yellowCards} / ${season.redCards}` },
  ];
  if (season.expectedGoals != null) {
    rows.push({ label: "xG", value: season.expectedGoals.toFixed(2) });
  }
  if (season.expectedAssists != null) {
    rows.push({ label: "xA", value: season.expectedAssists.toFixed(2) });
  }
  return rows;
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
  const displayName = shortPlayerName(profile);
  const seasonAppearances = season?.appearances ?? 0;
  const verdict = formVerdict(form, {
    ratedChartPoints: formSeries.length,
    seasonAppearances,
    tr,
  });
  const record = lastFiveRecord(recentMatches);
  const chartReady = formSeries.length >= FORM_CHART_MIN_MATCHES;
  const lastFiveKind = lastFiveSummaryKind(record, {
    seasonAppearances,
    matchRowCount: recentMatches.length,
  });
  const lastFiveLine =
    lastFiveKind === "record"
      ? `${tr("Last 5")}: ${record.wins}G ${record.draws}B ${record.losses}M`
      : lastFiveKind === "missing_match_rows"
        ? `${tr("Last 5")}: ${tr("match rows missing for W/D/L")}`
        : `${tr("Last 5")}: ${tr("no scored match results yet")}`;
  const formEmptyTitle =
    recentMatches.length > 0
      ? tr("Form chart needs rated match performances")
      : seasonAppearances > 0
        ? tr("Season apps exist but match-level ratings are missing")
        : tr("Form chart needs rated match performances");
  const formEmptyDetail =
    seasonAppearances > 0
      ? `${tr("Season appearances")}: ${seasonAppearances} · ${lastFiveLine}`
      : lastFiveLine;
  const radarAxes = radar.map((axis) => ({ ...axis, labelEn: tr(axis.labelEn) }));
  const showInjury = injury != null && injury.status !== "AVAILABLE";
  const injuryText = showInjury && injury ? availabilityLabel(injury, tr) : null;

  const metaBits = [
    profile.positionLabel,
    profile.nationality,
    profile.age != null ? String(profile.age) : null,
  ].filter(Boolean);

  const coreStats: Array<{
    icon: "ball" | "clock" | "star" | "target" | "pass" | "key" | "card";
    label: string;
    value: string;
  }> = season
    ? [
        { icon: "ball", label: tr("Goals / assists"), value: `${season.goals} / ${season.assists}` },
        { icon: "clock", label: tr("Minutes"), value: String(season.minutes) },
        { icon: "star", label: tr("Rating"), value: season.averageRating?.toFixed(2) ?? "—" },
        { icon: "target", label: tr("Shots / on target"), value: `${season.shots} / ${season.shotsOnTarget}` },
        { icon: "pass", label: tr("Pass accuracy"), value: formatPct(season.passAccuracy) },
        { icon: "key", label: tr("Key passes"), value: String(season.keyPasses) },
        { icon: "card", label: tr("Cards Y/R"), value: `${season.yellowCards} / ${season.redCards}` },
      ]
    : [];

  const profileRows: Array<{ label: string; value: ReactNode }> = [
    { label: tr("Age"), value: profile.age ?? "—" },
    { label: tr("Birth date"), value: birth ?? "—" },
    { label: tr("Position"), value: profile.positionLabel ?? "—" },
    { label: tr("Nationality"), value: profile.nationality ?? "—" },
    {
      label: tr("Height / weight"),
      value:
        profile.heightCm != null || profile.weightKg != null
          ? `${profile.heightCm ?? "—"} cm / ${profile.weightKg ?? "—"} kg`
          : "—",
    },
    {
      label: tr("Team"),
      value:
        profile.teamId && profile.teamName ? (
          <Link href={`/member/teams/${profile.teamId}`}>{profile.teamName}</Link>
        ) : (
          "—"
        ),
    },
  ];
  if (profile.marketValueLabel) {
    profileRows.push({ label: tr("Market value"), value: profile.marketValueLabel });
  }
  if (injuryText) {
    profileRows.push({
      label: tr("Availability"),
      value: <em className={styles.availBadge}>{injuryText}</em>,
    });
  }

  return (
    <main className={member.shell}>
      <MemberPortalHeader plan={user.plan} active="players" />
      <div className={member.page}>
        <header className={styles.hubBar}>
          <div className={styles.hubTitle}>
            <span className={styles.hubBrand} data-no-translate>
              Win<i>IQ</i>
            </span>
            <span className={styles.hubSep} aria-hidden />
            <p className={styles.hubName}>{tr("Player centre")}</p>
          </div>
          <Link className={styles.back} href="/member/professional?view=players">
            {`← ${tr("Players")}`}
          </Link>
        </header>

        <section className={styles.banner}>
          {profile.photoUrl ? (
            <Image
              className={styles.photo}
              src={profile.photoUrl}
              alt=""
              width={96}
              height={96}
            />
          ) : (
            <div className={styles.photoFall} aria-hidden>
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}

          <div className={styles.bannerBody}>
            <h1>{displayName}</h1>
            <p className={styles.bannerLine}>
              {profile.flagUrl ? (
                <Image
                  className={styles.flag}
                  src={profile.flagUrl}
                  alt=""
                  width={20}
                  height={14}
                />
              ) : null}
              <span>{metaBits.join(" · ") || tr("Profile from WinIQ database")}</span>
            </p>
            <div className={styles.bannerClub}>
              {profile.teamId && profile.teamName ? (
                <Link className={styles.teamLink} href={`/member/teams/${profile.teamId}`}>
                  {profile.teamLogoUrl ? (
                    <Image src={profile.teamLogoUrl} alt="" width={22} height={22} />
                  ) : null}
                  {profile.teamName}
                </Link>
              ) : null}
              {injuryText ? <em className={styles.injuryBadge}>{`${tr("Unavailable")} — ${injuryText}`}</em> : null}
            </div>
          </div>

          <aside className={styles.formBox} data-tone={verdict.tone}>
            <p>{verdict.label}</p>
            <ul className={styles.formLegend}>
              <li data-tone="up">{tr("Form rising")}</li>
              <li data-tone="flat">{tr("Form steady")}</li>
              <li data-tone="down">{tr("Form falling")}</li>
            </ul>
          </aside>

          {profile.shirtNumber != null ? (
            <div className={styles.shirtBadge}>
              <strong>#{profile.shirtNumber}</strong>
              <small>{tr("Shirt")}</small>
            </div>
          ) : null}
        </section>

        <div className={styles.highlights}>
          <HighlightCard
            icon="ball"
            label={tr("Goals / assists")}
            value={season ? `${season.goals} / ${season.assists}` : "—"}
          />
          <HighlightCard
            icon="star"
            label={tr("Rating")}
            value={season?.averageRating != null ? season.averageRating.toFixed(2) : "—"}
          />
          <HighlightCard
            icon="clock"
            label={tr("Minutes")}
            value={season ? String(season.minutes) : "—"}
          />
        </div>

        <div className={styles.columns}>
          <div className={styles.col}>
            <section className={styles.panel}>
              <h2>{tr("Profile")}</h2>
              <dl className={styles.kv}>
                {profileRows.map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className={styles.panel}>
              <h2>{tr("Form chart")}</h2>
              {chartReady ? (
                <>
                  <FormChart series={formSeries} />
                  <p className={styles.formFoot}>{lastFiveLine}</p>
                </>
              ) : (
                <>
                  <EmptyState
                    icon="chart"
                    title={formEmptyTitle}
                    detail={formEmptyDetail}
                  />
                  {season?.averageRating != null ? (
                    <p className={styles.formFoot}>
                      {`${tr("Season rating")}: ${season.averageRating.toFixed(2)} · ${tr("No match-level form series yet")}`}
                    </p>
                  ) : null}
                </>
              )}
            </section>

            <section className={styles.panel}>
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
                <EmptyState icon="stadium" title={tr("Recent match performances not available yet")} />
              )}
            </section>
          </div>

          <div className={styles.col}>
            <section className={styles.panel}>
              <h2>{tr("Season stats")}</h2>
              {season ? (
                <>
                  <div className={styles.seasonGrid}>
                    {seasonRows(season, tr).map((row) => (
                      <div key={row.label}>
                        <span>{row.label}</span>
                        <strong>{row.value}</strong>
                      </div>
                    ))}
                  </div>
                  <p className={styles.leaguePill}>
                    {tr("League")}: {season.leagueName} · {season.seasonYear}
                  </p>
                </>
              ) : (
                <EmptyState icon="target" title={tr("Season stats not available yet")} />
              )}
            </section>

            <section className={styles.panel}>
              <h2>{tr("Performance analysis")}</h2>
              {season ? (
                <div className={styles.analysis}>
                  <div>
                    <h3>{tr("Core stats")}</h3>
                    <ul className={styles.coreList}>
                      {coreStats.map((row) => (
                        <li key={row.label}>
                          <span className={styles.coreIcon}>
                            <LineIcon kind={row.icon} />
                          </span>
                          <span>{row.label}</span>
                          <strong>{row.value}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <StatsRadar
                    axes={radarAxes}
                    emptyLabel={tr("Stats radar needs denser season samples")}
                  />
                </div>
              ) : (
                <EmptyState icon="target" title={tr("Stats radar needs denser season samples")} />
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
