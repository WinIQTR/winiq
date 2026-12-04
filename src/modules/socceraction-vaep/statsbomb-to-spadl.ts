import {
  clampSpadlX,
  clampSpadlY,
  spadlBodypartId,
  spadlResultId,
  spadlTypeId,
  toSpadlCoords,
} from "./spadl";
import type {
  SpadlAction,
  SpadlActionType,
  SpadlBodypart,
  SpadlResult,
  StatsBombEventLike,
  StatsBombMatchSample,
} from "./types";

function loc(
  value: [number, number] | number[] | null | undefined,
): { x: number; y: number } | null {
  if (!value || value.length < 2) return null;
  const x = Number(value[0]);
  const y = Number(value[1]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

function bodypartFrom(
  raw: { name?: string } | null | undefined,
): SpadlBodypart {
  const name = (raw?.name ?? "").toLocaleLowerCase("en-US");
  if (name.includes("head")) return "head";
  if (name.includes("left")) return "foot_left";
  if (name.includes("right")) return "foot_right";
  if (name.includes("foot")) return "foot";
  if (!name) return "foot";
  return "other";
}

function mapType(event: StatsBombEventLike): SpadlActionType | null {
  const name = (event.type?.name ?? "").toLocaleLowerCase("en-US");
  if (name === "pass") {
    if (event.pass?.cross) return "cross";
    return "pass";
  }
  if (name === "carry" || name === "dribble") return "dribble";
  if (name === "shot") {
    const shotType = (event.shot?.type?.name ?? "").toLocaleLowerCase("en-US");
    if (shotType.includes("penalty")) return "shot_penalty";
    if (shotType.includes("free")) return "shot_freekick";
    return "shot";
  }
  if (name === "duel" || name === "tackle") return "tackle";
  if (name === "interception") return "interception";
  if (name === "clearance") return "clearance";
  if (name === "foul committed" || name === "foul") return "foul";
  if (name === "ball receipt*" || name === "ball receipt") return null;
  if (name === "pressure") return null;
  if (name === "goal keeper" || name === "goalkeeper") return "keeper_save";
  if (name === "block") return "interception";
  if (name === "miscontrol") return "bad_touch";
  if (name === "dispossessed") return "bad_touch";
  if (name === "ball recovery") return "interception";
  return null;
}

function mapResult(
  event: StatsBombEventLike,
  typeName: SpadlActionType,
): SpadlResult {
  if (typeName === "pass" || typeName === "cross") {
    const outcome = (event.pass?.outcome?.name ?? "").toLocaleLowerCase("en-US");
    if (!outcome) return "success";
    if (outcome.includes("offside")) return "offside";
    return "fail";
  }
  if (typeName.startsWith("shot")) {
    const outcome = (event.shot?.outcome?.name ?? "").toLocaleLowerCase("en-US");
    if (outcome === "goal") return "success";
    if (outcome.includes("offside")) return "offside";
    if (outcome.includes("own")) return "owngoal";
    return "fail";
  }
  if (typeName === "tackle") {
    const outcome = (event.duel?.outcome?.name ?? "").toLocaleLowerCase("en-US");
    if (outcome.includes("won") || outcome.includes("success")) return "success";
    if (outcome) return "fail";
    return "success";
  }
  if (typeName === "interception") {
    const outcome = (
      event.interception?.outcome?.name ?? ""
    ).toLocaleLowerCase("en-US");
    if (outcome.includes("fail") || outcome.includes("lost")) return "fail";
    return "success";
  }
  if (typeName === "dribble") return "success";
  if (typeName === "clearance") return "success";
  if (typeName === "foul") return "fail";
  return "success";
}

function endLocation(
  event: StatsBombEventLike,
  start: { x: number; y: number },
): { x: number; y: number } {
  return (
    loc(event.pass?.end_location) ??
    loc(event.shot?.end_location) ??
    loc(event.carry?.end_location) ??
    start
  );
}

/**
 * Convert StatsBomb-shaped offline events to SPADL-ish actions.
 * Stub normalizer: maps a practical subset (pass/carry/shot/duel/…) —
 * not a full socceraction.statsbomb parity port.
 */
export function statsBombEventsToSpadl(
  sample: StatsBombMatchSample,
): SpadlAction[] {
  const actions: SpadlAction[] = [];
  let actionId = 0;

  for (const event of sample.events) {
    const typeName = mapType(event);
    if (!typeName) continue;
    const startRaw = loc(event.location);
    if (!startRaw) continue;

    const start = toSpadlCoords(
      startRaw.x,
      startRaw.y,
      sample.pitchLength,
      sample.pitchWidth,
    );
    const endRaw = endLocation(event, startRaw);
    const end = toSpadlCoords(
      endRaw.x,
      endRaw.y,
      sample.pitchLength,
      sample.pitchWidth,
    );

    const minute = event.minute ?? 0;
    const second = event.second ?? 0;
    const bodypart = bodypartFrom(
      event.pass?.body_part ?? event.shot?.body_part ?? event.clearance?.body_part,
    );
    const resultName = mapResult(event, typeName);

    actions.push({
      gameId: sample.sampleId,
      originalEventId: event.id ?? null,
      actionId: actionId++,
      periodId: Math.max(1, event.period ?? 1),
      timeSeconds: minute * 60 + second,
      teamId: String(event.team?.id ?? "unknown"),
      teamName: event.team?.name ?? null,
      playerId: String(event.player?.id ?? "unknown"),
      playerName: event.player?.name ?? null,
      startX: clampSpadlX(start.x),
      startY: clampSpadlY(start.y),
      endX: clampSpadlX(end.x),
      endY: clampSpadlY(end.y),
      bodypartId: spadlBodypartId(bodypart),
      bodypartName: bodypart,
      typeId: spadlTypeId(typeName),
      typeName,
      resultId: spadlResultId(resultName),
      resultName,
    });
  }

  return actions;
}
