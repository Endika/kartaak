import { LocalStorageLocalePreference } from '@shared/i18n/localeStorage';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  localStorage.clear();
});

describe('LocalStorageLocalePreference', () => {
  it.each(['en', 'es', 'eu'])('loads the %s stored under kartaak.locale', (locale) => {
    localStorage.setItem('kartaak.locale', locale);
    expect(new LocalStorageLocalePreference().load()).toBe(locale);
  });

  it.each([null, '', 'fr', 'ES'])('loads null when the stored value is %j', (raw) => {
    if (raw !== null) localStorage.setItem('kartaak.locale', raw);
    expect(new LocalStorageLocalePreference().load()).toBeNull();
  });

  it('saves under kartaak.locale', () => {
    new LocalStorageLocalePreference().save('eu');
    expect(localStorage.getItem('kartaak.locale')).toBe('eu');
  });
});
