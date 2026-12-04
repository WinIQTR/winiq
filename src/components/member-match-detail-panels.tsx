"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { useLanguage } from "@/components/language-provider";
import {
  readFavoriteMatchIds,
  toggleFavoriteMatchId,
} from "@/lib/member-local-prefs";
import {
  formatMatchScore,
  matchStatusLabel,
  type MatchLiveBoard,
} from "@/lib/match-live-board-shared";

import styles from "../app/member/matches/[matchId]/member-match.module.css";

export function MemberMatchFavoriteButton({ matchId }: { matchId: number }) {
  const { t } = useLanguage();
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(readFavoriteMatchIds().includes(matchId));
  }, [matchId]);

  return (
    <button
      type="button"
      className={styles.favBtn}
      data-on={on ? "true" : "false"}
      aria-pressed={on}
      aria-label={on ? t("Remove from favorites") : t("Add to favorites")}
      onClick={() => setOn(toggleFavoriteMatchId(matchId).includes(matchId))}
    >
      {on ? "★" : "☆"}
    </button>
  );
}

export function MemberMatchLiveScore({
  board,
  locale = "tr",
}: {
  board: MatchLiveBoard | null;
  locale?: "tr" | "en";
}) {
  const score = formatMatchScore(board);
  const status = matchStatusLabel(board, locale);
  if (!score && !status) return null;

  return (
    <div
      className={styles.liveScore}
      data-status={board?.status ?? "SCHEDULED"}
      aria-live="polite"
    >
      {status ? <span className={styles.liveStatus}>{status}</span> : null}
      {score ? (
        <strong className={styles.liveDigits}>{score}</strong>
      ) : board?.status === "LIVE" ? (
        <strong className={styles.liveDigits}>–</strong>
      ) : null}
    </div>
  );
}

type TabMeta = { id: string; label: string };

const MARKETS_HASH = "#match-prediction-markets";

function openMarketsAnchor() {
  if (typeof window === "undefined") return false;
  return window.location.hash === MARKETS_HASH;
}

function scrollToMarketsAnchor() {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    document.getElementById("match-prediction-markets")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
}

export function MemberMatchDetailTabs({
  tabs,
  children,
}: {
  tabs: TabMeta[];
  children: ReactNode;
}) {
  const [active, setActive] = useState(() =>
    openMarketsAnchor() && tabs.some((tab) => tab.id === "summary")
      ? "summary"
      : (tabs[0]?.id ?? "summary"),
  );

  useEffect(() => {
    if (!tabs.some((tab) => tab.id === active) && tabs[0]) {
      setActive(tabs[0].id);
    }
  }, [active, tabs]);

  useEffect(() => {
    const focusMarkets = () => {
      if (!openMarketsAnchor()) return;
      if (tabs.some((tab) => tab.id === "summary")) {
        setActive("summary");
      }
      scrollToMarketsAnchor();
    };

    focusMarkets();
    window.addEventListener("hashchange", focusMarkets);
    return () => window.removeEventListener("hashchange", focusMarkets);
  }, [tabs]);

  if (!tabs.length) return null;

  return (
    <div className={styles.tabShell}>
      <div className={styles.tabBar} role="tablist" aria-label="Match sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            className={styles.tabBtn}
            data-active={active === tab.id ? "true" : "false"}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {Children.map(children, (child) => {
        if (!isValidElement(child)) return child;
        const el = child as ReactElement<{ "data-tab"?: string }>;
        const id = el.props["data-tab"];
        if (!id) return child;
        const isActive = id === active;
        return (
          <div
            key={id}
            role="tabpanel"
            hidden={!isActive}
            className={styles.tabPanel}
          >
            {/* Mount only the active tab so a CSS display override cannot leak Özet markets into Oran. */}
            {isActive ? child : null}
          </div>
        );
      })}
    </div>
  );
}
