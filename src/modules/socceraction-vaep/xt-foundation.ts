import { SPADL_FIELD_LENGTH, SPADL_FIELD_WIDTH, type SpadlAction, type XtActionValue } from "./types";

/**
 * Foundation 12×8 xT grid (Karun Singh / socceraction-style zoning).
 * Values are a deterministic progressive stub for offline demos only —
 * not a trained model and must never be shown as live match VAEP/xT truth.
 */
const XT_ROWS = 8;
const XT_COLS = 12;

/** Row-major: attack direction → +x (opponent goal at high x). */
const FOUNDATION_XT_GRID: number[][] = [
  [0.001, 0.002, 0.004, 0.007, 0.011, 0.016, 0.022, 0.03, 0.04, 0.055, 0.08, 0.12],
  [0.002, 0.003, 0.006, 0.01, 0.015, 0.022, 0.03, 0.04, 0.055, 0.075, 0.11, 0.16],
  [0.003, 0.005, 0.009, 0.014, 0.021, 0.03, 0.042, 0.058, 0.08, 0.11, 0.16, 0.22],
  [0.004, 0.007, 0.012, 0.018, 0.027, 0.038, 0.052, 0.07, 0.095, 0.13, 0.19, 0.28],
  [0.004, 0.007, 0.012, 0.018, 0.027, 0.038, 0.052, 0.07, 0.095, 0.13, 0.19, 0.28],
  [0.003, 0.005, 0.009, 0.014, 0.021, 0.03, 0.042, 0.058, 0.08, 0.11, 0.16, 0.22],
  [0.002, 0.003, 0.006, 0.01, 0.015, 0.022, 0.03, 0.04, 0.055, 0.075, 0.11, 0.16],
  [0.001, 0.002, 0.004, 0.007, 0.011, 0.016, 0.022, 0.03, 0.04, 0.055, 0.08, 0.12],
];

function cellIndex(x: number, y: number): { row: number; col: number } {
  const col = Math.min(
    XT_COLS - 1,
    Math.max(0, Math.floor((x / SPADL_FIELD_LENGTH) * XT_COLS)),
  );
  const row = Math.min(
    XT_ROWS - 1,
    Math.max(0, Math.floor((y / SPADL_FIELD_WIDTH) * XT_ROWS)),
  );
  return { row, col };
}

export function foundationXtAt(x: number, y: number): number {
  const { row, col } = cellIndex(x, y);
  return FOUNDATION_XT_GRID[row]![col]!;
}

const XT_ELIGIBLE = new Set([
  "pass",
  "cross",
  "dribble",
  "take_on",
  "shot",
  "shot_penalty",
  "shot_freekick",
  "freekick_short",
  "freekick_crossed",
  "corner_short",
  "corner_crossed",
  "throw_in",
  "goalkick",
]);

export function valueActionsWithFoundationXt(
  actions: readonly SpadlAction[],
): XtActionValue[] {
  return actions.map((action) => {
    const startXt = foundationXtAt(action.startX, action.startY);
    const endXt = foundationXtAt(action.endX, action.endY);
    const eligible =
      XT_ELIGIBLE.has(action.typeName) && action.resultName === "success";
    const deltaXt = eligible ? endXt - startXt : 0;
    return {
      actionId: action.actionId,
      typeName: action.typeName,
      startXt,
      endXt,
      deltaXt: Math.round(deltaXt * 1e6) / 1e6,
    };
  });
}

export function sumPositiveXt(values: readonly XtActionValue[]): number {
  let sum = 0;
  for (const row of values) {
    if (row.deltaXt > 0) sum += row.deltaXt;
  }
  return Math.round(sum * 1e6) / 1e6;
}
