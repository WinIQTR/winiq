/** Tue/Wed/Thu kickoffs (UTC) — schedule fatigue context from tikaml. */
export function isMidweekKickoff(kickoffAt: Date): boolean {
  const day = kickoffAt.getUTCDay();
  return day === 2 || day === 3 || day === 4;
}
