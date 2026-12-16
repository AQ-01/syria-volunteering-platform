import { describe, expect, it } from 'vitest';
import { balanceFromLedger, computeEarnedPoints, dailyHoursRemaining, MAX_HOURS_PER_DAY, MAX_HOURS_PER_SHIFT } from '../src/lib/points';
import type { PointsLedgerEntry } from '../src/lib/types';

describe('points engine (server-authoritative)', () => {
  it('awards base per hour plus completion bonus', () => {
    expect(computeEarnedPoints(1)).toBe(25);
    expect(computeEarnedPoints(4)).toBe(55);
    expect(computeEarnedPoints(0.5)).toBe(20);
  });
  it('rejects non-positive and over-cap hours', () => {
    expect(() => computeEarnedPoints(0)).toThrow();
    expect(() => computeEarnedPoints(-1)).toThrow();
    expect(() => computeEarnedPoints(MAX_HOURS_PER_SHIFT + 0.5)).toThrow();
  });
  it('enforces the daily cap remainder', () => {
    expect(dailyHoursRemaining(0)).toBe(MAX_HOURS_PER_DAY);
    expect(dailyHoursRemaining(16)).toBe(0);
    expect(dailyHoursRemaining(99)).toBe(0);
  });
  it('balance is the immutable ledger sum', () => {
    const entries: PointsLedgerEntry[] = [
      { id: '1', userId: 'u1', delta: 55, reason: 'shift_completed', referenceId: null, createdAt: '' },
      { id: '2', userId: 'u1', delta: -25, reason: 'reward_redeemed', referenceId: null, createdAt: '' },
      { id: '3', userId: 'u2', delta: 100, reason: 'shift_completed', referenceId: null, createdAt: '' },
    ];
    expect(balanceFromLedger(entries, 'u1')).toBe(30);
    expect(balanceFromLedger(entries, 'missing')).toBe(0);
  });
});
