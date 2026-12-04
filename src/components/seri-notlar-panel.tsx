"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import { useLanguage } from "@/components/language-provider";
import { formatNote } from "@/lib/seri-notlar/helpers";
import type {
  SeriCategoryBlock,
  SeriCategoryId,
  SeriNotlarReport,
  SeriStatValue,
  SeriTeamBundle,
} from "@/lib/seri-notlar/types";

import { SeriNotlarGenelTab } from "@/components/seri-notlar-genel-tab";
import { SeriNotlarKartTab } from "@/components/seri-notlar-kart-tab";
import { SeriNotlarKornerSutTab } from "@/components/seri-notlar-korner-sut-tab";
import { SeriNotlarSkorDagilimiTab } from "@/components/seri-notlar-skor-dagilimi-tab";

import styles from "./seri-notlar-panel.module.css";

type Props = {
  report: SeriNotlarReport;
  fromCache?: boolean;
  homeLogoUrl?: string | null;
  awayLogoUrl?: string | null;
  kickoffAt?: string | null;
};

const TAB_ORDER: Array<{ id: SeriCategoryId | "shared_h2h" | "shared_hakem"; labelEn: string }> = [
  { id: "genel", labelEn: "General" },
  { id: "saha", labelEn: "Home / Away" },
  { id: "ilk_yari", labelEn: "First half" },
  { id: "ikinci_yari", labelEn: "Second half" },
  { id: "gol_dakikalari", labelEn: "Goal minutes" },
  { id: "skor_dagilimi", labelEn: "Score distribution" },
  { id: "korner", labelEn: "Corners & shots" },
  { id: "kart", labelEn: "Cards" },
  { id: "oyuncular", labelEn: "Players" },
  { id: "hakem", labelEn: "Referee" },
  { id: "h2h", labelEn: "Head-to-head" },
];

function formatKickoffShort(value: string, locale: "tr" | "en") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(date);
}

function formatUpdatedAt(value: string, locale: "tr" | "en") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(date);
}

function periodLabel(period: string, t: (s: string) => string) {
  if (period === "last5") return t("Last 5");
  if (period === "last10") return t("Last 10");
  if (period === "h2h") return t("H2H");
  if (period === "career") return t("Career sample");
  return t("Season");
}

function scopeLabel(scope: string, t: (s: string) => string) {
  if (scope === "league") return t("League");
  if (scope === "h2h") return t("H2H");
  if (scope === "referee") return t("Referee");
  return t("All");
}

function pickCategory(
  bundle: SeriTeamBundle,
  shared: SeriNotlarReport["shared"],
  id: string,
): SeriCategoryBlock | null {
  if (id === "h2h") return shared.h2h;
  if (id === "hakem") return shared.hakem;
  if (id === "korner") {
    const corners = bundle.categories.find((c) => c.id === "korner");
    const shots = bundle.categories.find((c) => c.id === "sut");
    if (!corners && !shots) return null;
    if (!shots) return corners ?? null;
    if (!corners) return shots;
    return {
      ...corners,
      id: "korner",
      titleEn: "Corners & shots",
      available: corners.available || shots.available,
      emptyReasonEn:
        corners.available || shots.available
          ? null
          : corners.emptyReasonEn ?? shots.emptyReasonEn,
      notes: [...corners.notes, ...shots.notes].slice(0, 3),
      stats: [...corners.stats, ...shots.stats],
      meta: {
        ...corners.meta,
        sampleSize: Math.max(corners.meta.sampleSize, shots.meta.sampleSize),
        lowSample: corners.meta.lowSample || shots.meta.lowSample,
      },
    };
  }
  return bundle.categories.find((c) => c.id === id) ?? null;
}

function categoryAvailable(
  report: SeriNotlarReport,
  id: string,
): boolean {
  if (id === "h2h") return report.shared.h2h.available;
  if (id === "hakem") return report.shared.hakem.available;
  const home = pickCategory(report.home, report.shared, id);
  const away = pickCategory(report.away, report.shared, id);
  return Boolean(home?.available || away?.available);
}

/** On the Home/Away tab, each column shows that side's venue split for this fixture. */
function filterSahaForFixtureSide(
  block: SeriCategoryBlock | null,
  side: "home" | "away",
): SeriCategoryBlock | null {
  if (!block || block.id !== "saha") return block;
  const stats = block.stats.filter((stat) => stat.venue === side);
  const notes = block.notes.filter((note) =>
    side === "home"
      ? note.sourceEn.includes("home last")
      : note.sourceEn.includes("away last"),
  );
  const available = stats.some((stat) => stat.available) || notes.length > 0;
  return {
    ...block,
    stats,
    notes,
    available,
    emptyReasonEn: available ? null : block.emptyReasonEn ?? "Data not available",
    meta: {
      ...block.meta,
      sampleSize: Math.max(0, ...stats.map((stat) => stat.sampleSize)),
      lowSample: stats.some((stat) => stat.lowSample),
    },
  };
}

function isFormLike(stat: SeriStatValue) {
  return stat.key === "form" || /form/i.test(stat.key);
}

function isPositiveGoalDiff(stat: SeriStatValue) {
  return stat.key === "gd" && typeof stat.value === "string" && stat.value.startsWith("+");
}

function TeamMark({
  src,
  name,
  size = 28,
}: {
  src: string | null | undefined;
  name: string;
  size?: number;
}) {
  if (src) {
    return (
      <Image
        className={styles.teamLogo}
        src={src}
        alt=""
        width={size}
        height={size}
        unoptimized
      />
    );
  }
  return (
    <span className={styles.teamLogoFall} style={{ width: size, height: size }} aria-hidden>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function StatIcon({ statKey }: { statKey: string }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    "aria-hidden": true as const,
  };
  if (statKey === "form" || statKey.includes("wdl")) {
    return (
      <svg {...common}>
        <path d="M4 19V10M10 19V5M16 19v-6M22 19V8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (statKey === "ppg" || statKey.includes("points")) {
    return (
      <svg {...common}>
        <path
          d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.9 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8L12 3z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (statKey.includes("gf") || statKey.includes("scored") || statKey.includes("goal")) {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 4v16M4.5 9.5h15M4.5 14.5h15" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (statKey.includes("ga") || statKey.includes("conceded") || statKey.includes("clean")) {
    return (
      <svg {...common}>
        <path
          d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (statKey.includes("corner")) {
    return (
      <svg {...common}>
        <path d="M4 20V4h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="8" cy="16" r="2" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (statKey.includes("shot") || statKey.includes("sut")) {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (statKey.includes("card") || statKey.includes("yellow") || statKey.includes("foul")) {
    return (
      <svg {...common}>
        <rect x="7" y="4" width="10" height="16" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 19V10M12 19V5M19 19v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function StatRows({
  block,
  t,
  expanded,
}: {
  block: SeriCategoryBlock;
  t: (s: string) => string;
  expanded: boolean;
}) {
  if (!block.available) {
    return <p className={styles.colEmpty}>{t("Data not available")}</p>;
  }

  const available = block.stats.filter((s) => s.available);
  const visible = expanded ? block.stats : available.slice(0, 6);

  return (
    <ul className={styles.statList}>
      {visible.map((stat) => {
        const tone =
          isFormLike(stat) && stat.available
            ? "form"
            : isPositiveGoalDiff(stat)
              ? "positive"
              : "default";
        return (
          <li key={stat.key} className={styles.statRow} data-available={stat.available}>
            <span className={styles.statIcon} aria-hidden>
              <StatIcon statKey={stat.key} />
            </span>
            <div className={styles.statCopy}>
              <span className={styles.statLabel}>{t(stat.labelEn)}</span>
              <small>
                {periodLabel(stat.period, t)} · N={stat.sampleSize}
                {stat.lowSample ? ` · ${t("Low sample")}` : ""}
              </small>
            </div>
            <span className={styles.statValue} data-tone={tone}>
              {stat.available && stat.value != null ? stat.value : "—"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function WinIqMark() {
  return (
    <div className={styles.brand} data-no-translate aria-hidden>
      <span className={styles.brandGlyph}>W</span>
      <span className={styles.brandText}>
        Win<em>IQ</em>
      </span>
    </div>
  );
}

export function SeriNotlarPanel({
  report,
  fromCache = false,
  homeLogoUrl = null,
  awayLogoUrl = null,
  kickoffAt = null,
}: Props) {
  const { locale, t } = useLanguage();
  const [tab, setTab] = useState<string>("genel");
  const [expanded, setExpanded] = useState(false);

  const kickoffStamp = kickoffAt ? formatKickoffShort(kickoffAt, locale) : null;
  const updatedStamp = formatUpdatedAt(report.updatedAt, locale);

  const tabs = useMemo(() => {
    return TAB_ORDER.filter((item) => categoryAvailable(report, item.id));
  }, [report]);

  const activeTab = tabs.some((item) => item.id === tab) ? tab : (tabs[0]?.id ?? "genel");
  const homeRaw = pickCategory(report.home, report.shared, activeTab);
  const awayRaw = pickCategory(report.away, report.shared, activeTab);
  const homeBlock = filterSahaForFixtureSide(homeRaw, "home");
  const awayBlock = filterSahaForFixtureSide(awayRaw, "away");
  const sharedOnly = activeTab === "h2h" || activeTab === "hakem";

  const bannerText = useMemo(() => {
    if (activeTab === "saha") {
      const notes = [
        ...(homeRaw?.notes.filter((note) => note.sourceEn.includes("home last")) ?? []),
        ...(awayRaw?.notes.filter((note) => note.sourceEn.includes("away last")) ?? []),
      ].slice(0, 2);
      if (!notes.length) return null;
      return notes.map((note) => formatNote(note, t)).join(" ");
    }
    const bannerBlock = homeBlock?.available
      ? homeBlock
      : awayBlock?.available
        ? awayBlock
        : homeBlock;
    if (!bannerBlock?.notes.length) return null;
    return bannerBlock.notes
      .slice(0, 2)
      .map((note) => formatNote(note, t))
      .join(" ");
  }, [activeTab, homeRaw, awayRaw, homeBlock, awayBlock, t]);

  const metaBlock = homeBlock ?? awayBlock ?? report.shared.h2h;

  return (
    <section className={styles.root} aria-label={t("Series notes")}>
      <header className={styles.head}>
        <WinIqMark />
        <div className={styles.headCenter}>
          <h3>{t("Series notes")}</h3>
          <p>{t("Past match performance")}</p>
        </div>
        <div className={styles.headRight}>
          {kickoffStamp ? (
            <time className={styles.kickoffBadge} dateTime={kickoffAt ?? undefined}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.7" />
                <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              {kickoffStamp}
            </time>
          ) : null}
          {fromCache ? <span className={styles.cache}>{t("Cached")}</span> : null}
        </div>
      </header>

      <div className={styles.matchup} aria-label={`${report.homeTeam} vs ${report.awayTeam}`}>
        <div className={styles.teamCard}>
          <TeamMark src={homeLogoUrl} name={report.homeTeam} size={32} />
          <strong>{report.homeTeam}</strong>
        </div>
        <span className={styles.vs}>vs</span>
        <div className={styles.teamCard}>
          <TeamMark src={awayLogoUrl} name={report.awayTeam} size={32} />
          <strong>{report.awayTeam}</strong>
        </div>
      </div>

      <div className={styles.chipScroll} role="tablist" aria-label={t("Series notes")}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className={styles.chip}
            aria-selected={activeTab === item.id}
            data-active={activeTab === item.id}
            onClick={() => {
              setTab(item.id);
              setExpanded(false);
            }}
          >
            {t(item.labelEn)}
          </button>
        ))}
      </div>

      {bannerText ? (
        <div className={styles.infoBanner} role="status">
          <span className={styles.infoIcon} aria-hidden>
            i
          </span>
          <p>{bannerText}</p>
        </div>
      ) : null}

      {activeTab === "genel" ? (
        <SeriNotlarGenelTab
          homeTeam={report.homeTeam}
          awayTeam={report.awayTeam}
          homeLogoUrl={homeLogoUrl}
          awayLogoUrl={awayLogoUrl}
          homeBlock={homeBlock}
          awayBlock={awayBlock}
          t={t}
          provider={metaBlock?.meta.provider ?? report.provider}
          updatedStamp={updatedStamp}
        />
      ) : activeTab === "kart" ? (
        <SeriNotlarKartTab
          homeTeam={report.homeTeam}
          awayTeam={report.awayTeam}
          homeLogoUrl={homeLogoUrl}
          awayLogoUrl={awayLogoUrl}
          homeBlock={homeBlock}
          awayBlock={awayBlock}
          t={t}
        />
      ) : activeTab === "korner" ? (
        <SeriNotlarKornerSutTab
          homeTeam={report.homeTeam}
          awayTeam={report.awayTeam}
          homeLogoUrl={homeLogoUrl}
          awayLogoUrl={awayLogoUrl}
          homeBlock={homeBlock}
          awayBlock={awayBlock}
          t={t}
        />
      ) : activeTab === "skor_dagilimi" ? (
        <SeriNotlarSkorDagilimiTab
          homeTeam={report.homeTeam}
          awayTeam={report.awayTeam}
          homeLogoUrl={homeLogoUrl}
          awayLogoUrl={awayLogoUrl}
          homeBlock={homeBlock}
          awayBlock={awayBlock}
          t={t}
        />
      ) : sharedOnly ? (
        <div className={styles.sharedBlock}>
          {homeBlock ? (
            <StatRows block={homeBlock} t={t} expanded={expanded} />
          ) : (
            <p className={styles.colEmpty}>{t("Data not available")}</p>
          )}
        </div>
      ) : (
        <div className={styles.compare}>
          <div className={styles.col}>
            <div className={styles.colHead}>
              <TeamMark src={homeLogoUrl} name={report.homeTeam} size={24} />
              <strong>{report.homeTeam}</strong>
            </div>
            {homeBlock ? (
              <StatRows block={homeBlock} t={t} expanded={expanded} />
            ) : (
              <p className={styles.colEmpty}>{t("Data not available")}</p>
            )}
          </div>
          <div className={styles.col}>
            <div className={styles.colHead}>
              <TeamMark src={awayLogoUrl} name={report.awayTeam} size={24} />
              <strong>{report.awayTeam}</strong>
            </div>
            {awayBlock ? (
              <StatRows block={awayBlock} t={t} expanded={expanded} />
            ) : (
              <p className={styles.colEmpty}>{t("Data not available")}</p>
            )}
          </div>
        </div>
      )}

      <footer className={styles.footer}>
        {activeTab === "genel" || activeTab === "kart" || activeTab === "korner" || activeTab === "skor_dagilimi" ? null : (homeBlock?.stats.filter((s) => s.available).length ?? 0) > 6 ||
        (awayBlock?.stats.filter((s) => s.available).length ?? 0) > 6 ? (
          <button type="button" className={styles.moreLink} onClick={() => setExpanded((v) => !v)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <rect x="4" y="4" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
              <rect x="13" y="4" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
              <rect x="4" y="13" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
              <rect x="13" y="13" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
            </svg>
            {expanded ? t("Show less") : `${t("All statistics")} >`}
          </button>
        ) : (
          <span className={styles.moreLinkStatic}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <rect x="4" y="4" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
              <rect x="13" y="4" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
              <rect x="4" y="13" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
              <rect x="13" y="13" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.7" />
            </svg>
            {t("All statistics")}
          </span>
        )}
        <p className={styles.metaLine}>
          {t("Scope")}: {scopeLabel(metaBlock?.meta.scope ?? report.scope, t)} · {t("Provider")}:{" "}
          {metaBlock?.meta.provider ?? report.provider}
          {updatedStamp ? ` · ${t("Updated")}: ${updatedStamp}` : ""}
        </p>
      </footer>

      {activeTab === "genel" ? (
        <details className={styles.extra}>
          <summary>{t("Penalties & set pieces")}</summary>
          {(() => {
            const homePen = report.home.categories.find((c) => c.id === "penalti");
            const awayPen = report.away.categories.find((c) => c.id === "penalti");
            if (!homePen?.available && !awayPen?.available) {
              return <p className={styles.colEmpty}>{t("Data not available")}</p>;
            }
            return (
              <div className={styles.compare}>
                <div className={styles.col}>
                  <div className={styles.colHead}>
                    <TeamMark src={homeLogoUrl} name={report.homeTeam} size={24} />
                    <strong>{report.homeTeam}</strong>
                  </div>
                  {homePen ? (
                    <StatRows block={homePen} t={t} expanded />
                  ) : (
                    <p className={styles.colEmpty}>{t("Data not available")}</p>
                  )}
                </div>
                <div className={styles.col}>
                  <div className={styles.colHead}>
                    <TeamMark src={awayLogoUrl} name={report.awayTeam} size={24} />
                    <strong>{report.awayTeam}</strong>
                  </div>
                  {awayPen ? (
                    <StatRows block={awayPen} t={t} expanded />
                  ) : (
                    <p className={styles.colEmpty}>{t("Data not available")}</p>
                  )}
                </div>
              </div>
            );
          })()}
        </details>
      ) : null}
    </section>
  );
}
