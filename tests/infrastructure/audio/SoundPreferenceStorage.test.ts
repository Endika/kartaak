import { LocalStorageSoundPreference } from '@infrastructure/audio/SoundPreferenceStorage';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  localStorage.clear();
});

describe('LocalStorageSoundPreference', () => {
  it('defaults to enabled when nothing is stored', () => {
    expect(new LocalStorageSoundPreference().load()).toBe(true);
  });

  it.each([
    ['0', false],
    ['false', false],
    ['1', true],
    ['true', true],
    ['', true],
    ['garbage', true],
  ])('reads %j under kartaak.sounds.enabled as %s', (raw, expected) => {
    localStorage.setItem('kartaak.sounds.enabled', raw);
    expect(new LocalStorageSoundPreference().load()).toBe(expected);
  });

  it.each([
    [true, '1'],
    [false, '0'],
  ])('saves %s as %j under kartaak.sounds.enabled', (enabled, raw) => {
    new LocalStorageSoundPreference().save(enabled);
    expect(localStorage.getItem('kartaak.sounds.enabled')).toBe(raw);
  });
});
