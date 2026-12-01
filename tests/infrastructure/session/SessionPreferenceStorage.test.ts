import {
  DEFAULT_SESSION_SIZE,
  LocalStorageSessionPreference,
  SESSION_SIZE_OPTIONS,
  sessionSizeToLimit,
} from '@infrastructure/session/SessionPreferenceStorage';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  localStorage.clear();
});

describe('LocalStorageSessionPreference', () => {
  it('defaults to 20 and offers the fixed sizes', () => {
    expect(DEFAULT_SESSION_SIZE).toBe(20);
    expect(SESSION_SIZE_OPTIONS).toEqual([5, 10, 20, 50, 100, 'all']);
  });

  it.each([
    ['5', 5],
    ['10', 10],
    ['20', 20],
    ['50', 50],
    ['100', 100],
    ['all', 'all'],
  ])('reads %j under kartaak.session.size as %j', (raw, expected) => {
    localStorage.setItem('kartaak.session.size', raw);
    expect(new LocalStorageSessionPreference().load()).toBe(expected);
  });

  it.each([null, '', '0', '7', '-5', 'abc', 'ALL', 'Infinity', 'NaN'])(
    'falls back to the default when the stored value is %j',
    (raw) => {
      if (raw !== null) localStorage.setItem('kartaak.session.size', raw);
      expect(new LocalStorageSessionPreference().load()).toBe(20);
    },
  );

  it.each([
    [5, '5'],
    ['all', 'all'],
  ] as const)('saves %j as %j under kartaak.session.size', (size, raw) => {
    new LocalStorageSessionPreference().save(size);
    expect(localStorage.getItem('kartaak.session.size')).toBe(raw);
  });

  it('sessionSizeToLimit is unlimited only for all', () => {
    expect(sessionSizeToLimit('all')).toBeUndefined();
    expect(sessionSizeToLimit(50)).toBe(50);
  });
});
