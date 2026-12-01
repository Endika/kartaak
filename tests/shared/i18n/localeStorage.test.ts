import { LocalStorageLocalePreference } from '@shared/i18n/localeStorage';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  localStorage.clear();
});

describe('LocalStorageLocalePreference', () => {
  it.each(['fr'])('loads null when the stored value is %j', (raw) => {
    if (raw !== null) localStorage.setItem('kartaak.locale', raw);
    expect(new LocalStorageLocalePreference().load()).toBeNull();
  });

  it('saves under kartaak.locale', () => {
    new LocalStorageLocalePreference().save('eu');
    expect(localStorage.getItem('kartaak.locale')).toBe('eu');
  });
});
