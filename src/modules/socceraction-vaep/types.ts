/**
 * socceraction-inspired VAEP / xT foundation (MIT ideas).
 * Offline StatsBomb open-data shaped events → SPADL-ish actions.
 * No API-Football, no scrape, no fake live VAEP scores.
 */

export const SPADL_FIELD_LENGTH = 105;
export const SPADL_FIELD_WIDTH = 68;

export const SPADL_ACTION_TYPES = [
  "pass",
  "cross",
  "throw_in",
  "freekick_crossed",
  "freekick_short",
  "corner_crossed",
  "corner_short",
  "take_on",
  "foul",
  "tackle",
  "interception",
  "shot",
  "shot_penalty",
  "shot_freekick",
  "keeper_save",
  "keeper_claim",
  "keeper_punch",
  "keeper_pick_up",
  "clearance",
  "bad_touch",
  "non_action",
  "dribble",
  "goalkick",
] as const;

export type SpadlActionType = (typeof SPADL_ACTION_TYPES)[number];

export const SPADL_RESULTS = [
  "fail",
  "success",
  "offside",
  "owngoal",
  "yellow_card",
  "red_card",
] as const;

export type SpadlResult = (typeof SPADL_RESULTS)[number];

export const SPADL_BODYPARTS = [
  "foot",
  "head",
  "other",
  "head/other",
  "foot_left",
  "foot_right",
] as const;

export type SpadlBodypart = (typeof SPADL_BODYPARTS)[number];

/** Minimal StatsBomb open-data event fields we accept offline. */
export type StatsBombEventLike = {
  id?: string;
  index?: number;
  period?: number;
  minute?: number;
  second?: number;
  type?: { id?: number; name?: string } | null;
  possession?: number;
  possession_team?: { id?: number; name?: string } | null;
  play_pattern?: { id?: number; name?: string } | null;
  team?: { id?: number; name?: string } | null;
  player?: { id?: number; name?: string } | null;
  position?: { id?: number; name?: string } | null;
  location?: [number, number] | number[] | null;
  duration?: number | null;
  under_pressure?: boolean | null;
  /** Pass / shot / carry payloads (subset). */
  pass?: {
    end_location?: [number, number] | number[] | null;
    outcome?: { id?: number; name?: string } | null;
    cross?: boolean | null;
    body_part?: { id?: number; name?: string } | null;
  } | null;
  shot?: {
    end_location?: [number, number] | number[] | null;
    outcome?: { id?: number; name?: string } | null;
    body_part?: { id?: number; name?: string } | null;
    type?: { id?: number; name?: string } | null;
  } | null;
  carry?: {
    end_location?: [number, number] | number[] | null;
  } | null;
  duel?: {
    type?: { id?: number; name?: string } | null;
    outcome?: { id?: number; name?: string } | null;
  } | null;
  clearance?: {
    body_part?: { id?: number; name?: string } | null;
  } | null;
  interception?: {
    outcome?: { id?: number; name?: string } | null;
  } | null;
};

export type StatsBombMatchSample = {
  /** Local offline sample id (not a live WinIQ match id). */
  sampleId: string;
  source: "statsbomb_open_data_shaped";
  /** Human label — e.g. illustrative short possession. */
  label: string;
  competition?: string | null;
  homeTeam?: string | null;
  awayTeam?: string | null;
  notes?: string | null;
  /** Pitch units in source (StatsBomb open data uses 120×80). */
  pitchLength: number;
  pitchWidth: number;
  events: StatsBombEventLike[];
};

export type SpadlAction = {
  gameId: string;
  originalEventId: string | null;
  actionId: number;
  periodId: number;
  timeSeconds: number;
  teamId: string;
  teamName: string | null;
  playerId: string;
  playerName: string | null;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  bodypartId: number;
  bodypartName: SpadlBodypart;
  typeId: number;
  typeName: SpadlActionType;
  resultId: number;
  resultName: SpadlResult;
};

export type XtActionValue = {
  actionId: number;
  typeName: SpadlActionType;
  startXt: number;
  endXt: number;
  /** end − start for successful progressive actions; 0 otherwise. */
  deltaXt: number;
};

export type VaepStatus = "foundation_pending" | "unavailable";

export type OfflineActionValueReport = {
  sampleId: string;
  label: string;
  spadlCount: number;
  actions: SpadlAction[];
  xt: {
    framework: "xT";
    grid: "12x8_foundation";
    /** Sum of positive ΔxT on the offline sample only. */
    totalPositiveDelta: number;
    actions: XtActionValue[];
  };
  vaep: {
    framework: "VAEP";
    status: VaepStatus;
    reasonTr: string;
    reasonEn: string;
  };
  disclaimerTr: string;
  disclaimerEn: string;
};

/** Live match gate — never invent scores without an offline artifact. */
export type MemberVaepInsight =
  | {
      kind: "unavailable";
      titleTr: string;
      titleEn: string;
      bodyTr: string;
      bodyEn: string;
    }
  | {
      kind: "offline_sample";
      titleTr: string;
      titleEn: string;
      report: OfflineActionValueReport;
    };
