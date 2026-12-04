import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import { loadTeamHub } from "@/lib/team-hub";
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

  const { profile, standing, matches, streakFacts } = hub;
  const venueLine = [profile.venueName, profile.venueCity]
    .filter(Boolean)
    .join(" · ");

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
            <div className={styles.logo} style={{ width: 64, height: 64 }} />
          )}
          <div className={styles.heroMeta}>
            <p>{tr("Team hub")}</p>
            <h1>{profile.name}</h1>
            <span>
              {[profile.countryName, profile.founded ? String(profile.founded) : null, venueLine]
                .filter(Boolean)
                .join(" · ") || tr("Profile from WinIQ database")}
            </span>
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

        {streakFacts.length ? (
          <section className={styles.facts} aria-label={tr("Series notes")}>
            {streakFacts.map((fact) => (
              <span className={styles.fact} key={`${fact.kind}-${fact.sourceEn}-${fact.sampleSize}`}>
                {formatStreakFact(fact, tr)}
              </span>
            ))}
          </section>
        ) : null}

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
                          <Link
                            className={styles.opp}
                            href={`/member/matches/${m.id}`}
                          >
                            {m.opponentLogoUrl ? (
                              <Image
                                src={m.opponentLogoUrl}
                                alt=""
                                width={22}
                                height={22}
                              />
                            ) : null}
                            <span>
                              {m.opponentName}{" "}
                              <span className={styles.ha}>
                                ({m.isHome ? tr("H") : tr("A")})
                              </span>
                            </span>
                          </Link>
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
