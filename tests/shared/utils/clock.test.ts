import { addDaysIso, dateKeyFromIso, dayKeyAt, nowIso, todayKey } from '@shared/utils/clock';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-10T23:30:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('nowIso and todayKey follow the system clock in UTC', () => {
    expect(nowIso()).toBe('2026-03-10T23:30:00.000Z');
    expect(todayKey()).toBe('2026-03-10');
  });

  it.each([
    [3, '2026-03-13T00:00:00.000Z'],
    [-2, '2026-03-08T00:00:00.000Z'],
    [0, '2026-03-10T00:00:00.000Z'],
    [25, '2026-04-04T00:00:00.000Z'],
  ])('addDaysIso moves 2026-03-10 by %i days', (days, expected) => {
    expect(addDaysIso('2026-03-10T00:00:00.000Z', days)).toBe(expected);
  });

  it.each([
    [1, '2026-03-11'],
    [-1, '2026-03-09'],
    [-10, '2026-02-28'],
  ])('dayKeyAt(%i) is %s', (offset, expected) => {
    expect(dayKeyAt(offset)).toBe(expected);
  });

  it('dateKeyFromIso keeps only the date part', () => {
    expect(dateKeyFromIso('2026-03-10T23:30:00.000Z')).toBe('2026-03-10');
  });
});
