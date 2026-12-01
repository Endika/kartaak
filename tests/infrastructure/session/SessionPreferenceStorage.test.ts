import {
  LocalStorageSessionPreference,
  sessionSizeToLimit,
} from '@infrastructure/session/SessionPreferenceStorage';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  localStorage.clear();
});

describe('LocalStorageSessionPreference', () => {
  it.each([
    ['50', 50],
    ['all', 'all'],
  ])('reads %j under kartaak.session.size as %j', (raw, expected) => {
    localStorage.setItem('kartaak.session.size', raw);
    expect(new LocalStorageSessionPreference().load()).toBe(expected);
  });

  it.each([null])('falls back to the default when the stored value is %j', (raw) => {
    if (raw !== null) localStorage.setItem('kartaak.session.size', raw);
    expect(new LocalStorageSessionPreference().load()).toBe(20);
  });

  it.each([[5, '5']] as const)('saves %j as %j under kartaak.session.size', (size, raw) => {
    new LocalStorageSessionPreference().save(size);
    expect(localStorage.getItem('kartaak.session.size')).toBe(raw);
  });

  it('sessionSizeToLimit is unlimited only for all', () => {
    expect(sessionSizeToLimit('all')).toBeUndefined();
    expect(sessionSizeToLimit(50)).toBe(50);
  });
});
