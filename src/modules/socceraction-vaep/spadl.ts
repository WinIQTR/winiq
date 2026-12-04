import {
  SPADL_ACTION_TYPES,
  SPADL_BODYPARTS,
  SPADL_FIELD_LENGTH,
  SPADL_FIELD_WIDTH,
  SPADL_RESULTS,
  type SpadlActionType,
  type SpadlBodypart,
  type SpadlResult,
} from "./types";

export function spadlTypeId(name: SpadlActionType): number {
  return SPADL_ACTION_TYPES.indexOf(name);
}

export function spadlResultId(name: SpadlResult): number {
  return SPADL_RESULTS.indexOf(name);
}

export function spadlBodypartId(name: SpadlBodypart): number {
  return SPADL_BODYPARTS.indexOf(name);
}

export function clampSpadlX(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(SPADL_FIELD_LENGTH, x));
}

export function clampSpadlY(y: number): number {
  if (!Number.isFinite(y)) return 0;
  return Math.max(0, Math.min(SPADL_FIELD_WIDTH, y));
}

/** Map provider pitch coords → SPADL meters (default StatsBomb 120×80). */
export function toSpadlCoords(
  x: number,
  y: number,
  pitchLength: number,
  pitchWidth: number,
): { x: number; y: number } {
  const length = pitchLength > 0 ? pitchLength : 120;
  const width = pitchWidth > 0 ? pitchWidth : 80;
  return {
    x: clampSpadlX((x / length) * SPADL_FIELD_LENGTH),
    y: clampSpadlY((y / width) * SPADL_FIELD_WIDTH),
  };
}

export function isSpadlActionType(value: string): value is SpadlActionType {
  return (SPADL_ACTION_TYPES as readonly string[]).includes(value);
}
