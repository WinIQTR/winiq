export type MemberDataFreshnessSource =
  | "neon_import_run"
  | "neon_smart_pick"
  | "snapshot_file"
  | "none";

export type MemberDataFreshness = {
  /** ISO-8601 timestamp, or null when no real freshness signal exists. Never wall-clock. */
  updatedAtIso: string | null;
  source: MemberDataFreshnessSource;
};

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/** Pick the newest valid timestamp. Returns null when every candidate is missing/invalid. */
export function pickLatestIso(
  ...candidates: Array<Date | string | null | undefined>
): string | null {
  let latest: Date | null = null;
  for (const candidate of candidates) {
    const date = toValidDate(candidate);
    if (!date) continue;
    if (!latest || date.getTime() > latest.getTime()) {
      latest = date;
    }
  }
  return latest ? latest.toISOString() : null;
}

export function resolveMemberDataFreshness(input: {
  importRunFinishedAt?: Date | string | null;
  smartPickPublishedAt?: Date | string | null;
  smartPickSettledAt?: Date | string | null;
  smartPickUpdatedAt?: Date | string | null;
  snapshotGeneratedAt?: Date | string | null;
}): MemberDataFreshness {
  const importAt = toValidDate(input.importRunFinishedAt);
  const smartAt = toValidDate(
    pickLatestIso(
      input.smartPickPublishedAt,
      input.smartPickSettledAt,
      input.smartPickUpdatedAt,
    ),
  );

  let neonWinner: Date | null = null;
  let neonSource: MemberDataFreshnessSource = "neon_import_run";
  if (importAt && smartAt) {
    if (importAt.getTime() >= smartAt.getTime()) {
      neonWinner = importAt;
      neonSource = "neon_import_run";
    } else {
      neonWinner = smartAt;
      neonSource = "neon_smart_pick";
    }
  } else if (importAt) {
    neonWinner = importAt;
    neonSource = "neon_import_run";
  } else if (smartAt) {
    neonWinner = smartAt;
    neonSource = "neon_smart_pick";
  }

  if (neonWinner) {
    return { updatedAtIso: neonWinner.toISOString(), source: neonSource };
  }

  const snapshotIso = pickLatestIso(input.snapshotGeneratedAt);
  if (snapshotIso) {
    return { updatedAtIso: snapshotIso, source: "snapshot_file" };
  }

  return { updatedAtIso: null, source: "none" };
}
