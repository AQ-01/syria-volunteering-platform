import type { PointsLedgerEntry } from './types';

/** Server-authoritative points rules (spec §4.4). Client never supplies these values. */
export const POINTS_PER_HOUR = 10;
export const COMPLETION_BONUS = 15;
export const MAX_HOURS_PER_SHIFT = 12;
export const MAX_HOURS_PER_DAY = 16;

export function computeEarnedPoints(verifiedHours: number): number {
  if (!Number.isFinite(verifiedHours) || verifiedHours <= 0) throw new Error('verifiedHours must be positive');
  if (verifiedHours > MAX_HOURS_PER_SHIFT) throw new Error(`verifiedHours exceeds per-shift cap (${MAX_HOURS_PER_SHIFT})`);
  return Math.round(verifiedHours * POINTS_PER_HOUR) + COMPLETION_BONUS;
}

/** Remaining claimable hours today under the daily anti-gaming cap. */
export function dailyHoursRemaining(hoursAlreadyVerifiedToday: number): number {
  return Math.max(0, MAX_HOURS_PER_DAY - hoursAlreadyVerifiedToday);
}

export function balanceFromLedger(entries: PointsLedgerEntry[], userId: string): number {
  return entries.filter((e) => e.userId === userId).reduce((sum, e) => sum + e.delta, 0);
}
