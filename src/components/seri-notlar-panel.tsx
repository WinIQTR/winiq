"use client";

import { useMemo, useState } from "react";

import { useLanguage } from "@/components/language-provider";
import { formatNote } from "@/lib/seri-notlar/helpers";
import type {
  SeriCategoryBlock,
  SeriCategoryId,
  SeriNotlarReport,
  SeriTeamBundle,
} from "@/lib/seri-notlar/types";

import styles from "./seri-notlar-panel.module.css";

type Props = {
  report: SeriNotlarReport;
  fromCache?: boolean;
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

function formatUpdatedAt(value: string, locale: "tr" | "en") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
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

function pickCategory(
  bundle: SeriTeamBundle,
  shared: SeriNotlarReport["shared"],
  id: string,
): SeriCategoryBlock | null {
  if (id === "h2h") return shared.h2h;
  if (id === "hakem") return shared.hakem;
  if (id === "korner") {
    // Merge corners + shots under one chip as per UI brief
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

function CategoryView({
  block,
  t,
  locale,
  expanded,
  onToggle,
}: {
  block: SeriCategoryBlock;
  t: (s: string) => string;
  locale: "tr" | "en";
  expanded: boolean;
  onToggle: () => void;
}) {
  if (!block.available) {
    return (
      <div className={styles.empty}>
        <p>{t(block.emptyReasonEn ?? "Data not available")}</p>
      </div>
    );
  }

  const visibleStats = expanded ? block.stats : block.stats.filter((s) => s.available).slice(0, 6);

  return (
    <div className={styles.catBody}>
      {block.notes.length ? (
        <ul className={styles.notes}>
          {block.notes.map((note, index) => (
            <li key={`${note.sourceEn}-${index}`}>
              {formatNote(note, t)}
              {note.lowSample ? (
                <span className={styles.low}>{t("Low sample")}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <ul className={styles.stats}>
        {visibleStats.map((stat) => (
          <li key={stat.key} className={styles.statRow} data-available={stat.available}>
            <div className={styles.statLabel}>
              <span>{t(stat.labelEn)}</span>
              <small>
                {periodLabel(stat.period, t)} · N={stat.sampleSize}
                {stat.lowSample ? ` · ${t("Low sample")}` : ""}
              </small>
            </div>
            <div className={styles.statValue}>
              {stat.available && stat.value != null ? stat.value : t("Data not available")}
            </div>
            {stat.available && stat.rate != null ? (
              <span className={styles.bar} aria-hidden>
                <i style={{ width: `${Math.max(4, Math.min(100, stat.rate * 100))}%` }} />
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      {block.stats.filter((s) => s.available).length > 6 ? (
        <button type="button" className={styles.moreBtn} onClick={onToggle}>
          {expanded ? t("Show less") : t("All statistics")}
        </button>
      ) : null}

      <p className={styles.metaLine}>
        {t("Scope")}: {block.meta.scope} · {t("Provider")}: {block.meta.provider}
        {block.meta.updatedAt
          ? ` · ${t("Updated")} ${formatUpdatedAt(block.meta.updatedAt, locale)}`
          : ""}
      </p>
    </div>
  );
}

export function SeriNotlarPanel({ report, fromCache = false }: Props) {
  const { locale, t } = useLanguage();
  const [side, setSide] = useState<"home" | "away">("home");
  const [tab, setTab] = useState<string>("genel");
  const [expanded, setExpanded] = useState(false);

  const bundle = side === "home" ? report.home : report.away;
  const stamp = formatUpdatedAt(report.updatedAt, locale);

  const tabs = useMemo(() => {
    return TAB_ORDER.filter((item) => {
      if (item.id === "hakem") return report.shared.hakem.available;
      return true;
    });
  }, [report.shared.hakem.available]);

  const active = pickCategory(bundle, report.shared, tab) ?? pickCategory(bundle, report.shared, "genel");

  return (
    <section className={styles.root} aria-label={t("Series notes")}>
      <header className={styles.head}>
        <div>
          <h3>{t("Series notes")}</h3>
          <p className={styles.sub}>
            {t("Past-performance descriptive stats only — not a prediction guarantee.")}
          </p>
        </div>
        <div className={styles.headMeta}>
          {stamp ? <time dateTime={report.updatedAt}>{stamp}</time> : null}
          {fromCache ? <span className={styles.cache}>{t("Cached")}</span> : null}
        </div>
      </header>

      <div className={styles.sideSwitch} role="group" aria-label={t("Team")}>
        <button
          type="button"
          data-active={side === "home"}
          onClick={() => {
            setSide("home");
            setExpanded(false);
          }}
        >
          {report.homeTeam}
        </button>
        <button
          type="button"
          data-active={side === "away"}
          onClick={() => {
            setSide("away");
            setExpanded(false);
          }}
        >
          {report.awayTeam}
        </button>
      </div>

      <div className={styles.chipScroll} role="tablist" aria-label={t("Series notes")}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className={styles.chip}
            aria-selected={tab === item.id}
            data-active={tab === item.id}
            onClick={() => {
              setTab(item.id);
              setExpanded(false);
            }}
          >
            {t(item.labelEn)}
          </button>
        ))}
      </div>

      {active ? (
        <CategoryView
          block={active}
          t={t}
          locale={locale}
          expanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
        />
      ) : (
        <p className={styles.empty}>{t("Data not available")}</p>
      )}

      {/* Penalties sit under Genel/Kart flow — still reachable via skor when needed */}
      {tab === "genel" ? (
        <details className={styles.extra}>
          <summary>{t("Penalties & set pieces")}</summary>
          {(() => {
            const pen = bundle.categories.find((c) => c.id === "penalti");
            if (!pen) return <p className={styles.empty}>{t("Data not available")}</p>;
            return (
              <CategoryView
                block={pen}
                t={t}
                locale={locale}
                expanded
                onToggle={() => undefined}
              />
            );
          })()}
        </details>
      ) : null}
    </section>
  );
}
