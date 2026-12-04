"use client";

import { useLanguage } from "@/components/language-provider";
import { MEMBER_ODDS_BAND_DEFS } from "@/lib/member-odds-bands";
import {
  DEFAULT_PROPHIT_FILTER,
  PROPHIT_PROB_FLOORS,
  type ProphitFilterState,
  type ProphitMarketMode,
  type ProphitOddsBandKey,
  type ProphitProbFloor,
} from "@/modules/prophit-filters";

import styles from "./member-prophit-filters.module.css";

export function MemberProphitFilters({
  value,
  onChange,
  idPrefix = "prophit",
}: {
  value: ProphitFilterState;
  onChange: (next: ProphitFilterState) => void;
  idPrefix?: string;
}) {
  const { t } = useLanguage();

  const setBand = (oddsBand: ProphitOddsBandKey) =>
    onChange({ ...value, oddsBand });
  const setFloor = (probFloor: ProphitProbFloor) =>
    onChange({ ...value, probFloor });
  const setMode = (marketMode: ProphitMarketMode) =>
    onChange({ ...value, marketMode });

  const active =
    value.oddsBand !== "ALL" ||
    value.probFloor != null ||
    value.marketMode !== "1x2";

  return (
    <section
      className={styles.wrap}
      aria-labelledby={`${idPrefix}-title`}
      data-active={active}
    >
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow} data-no-translate>
            PROPHIT · FILTERS
          </p>
          <h2 id={`${idPrefix}-title`}>{t("Odds × probability filters")}</h2>
          <p className={styles.hint}>
            {t(
              "Filter by odds band and model probability. Toggle 1X2 to double chance when reading match-result picks.",
            )}
          </p>
        </div>
        {active ? (
          <button
            type="button"
            className={styles.reset}
            onClick={() => onChange({ ...DEFAULT_PROPHIT_FILTER })}
          >
            {t("Reset filters")}
          </button>
        ) : null}
      </div>

      <div className={styles.block}>
        <span className={styles.label}>{t("Odds band")}</span>
        <div className={styles.chips} role="toolbar" aria-label={t("Odds band")}>
          <button
            type="button"
            className={styles.chip}
            data-active={value.oddsBand === "ALL"}
            onClick={() => setBand("ALL")}
          >
            {t("All")}
          </button>
          {MEMBER_ODDS_BAND_DEFS.map((band) => (
            <button
              key={band.key}
              type="button"
              className={styles.chip}
              data-active={value.oddsBand === band.key}
              onClick={() => setBand(band.key)}
            >
              {band.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.block}>
        <span className={styles.label}>{t("Probability floor")}</span>
        <div
          className={styles.chips}
          role="toolbar"
          aria-label={t("Probability floor")}
        >
          <button
            type="button"
            className={styles.chip}
            data-active={value.probFloor == null}
            onClick={() => setFloor(null)}
          >
            {t("All")}
          </button>
          {PROPHIT_PROB_FLOORS.map((floor) => (
            <button
              key={floor}
              type="button"
              className={styles.chip}
              data-active={value.probFloor === floor}
              onClick={() => setFloor(floor)}
            >
              ≥{floor}%
            </button>
          ))}
        </div>
      </div>

      <div className={styles.block}>
        <span className={styles.label}>{t("Market view")}</span>
        <div className={styles.modeRow} role="group" aria-label={t("Market view")}>
          <button
            type="button"
            className={styles.mode}
            data-active={value.marketMode === "1x2"}
            onClick={() => setMode("1x2")}
          >
            1X2
          </button>
          <button
            type="button"
            className={styles.mode}
            data-active={value.marketMode === "double_chance"}
            onClick={() => setMode("double_chance")}
          >
            {t("Double Chance")}
          </button>
        </div>
      </div>
    </section>
  );
}
