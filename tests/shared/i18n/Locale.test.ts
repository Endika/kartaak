import { isLocale, LOCALE_LABELS, LOCALES } from '@shared/i18n/Locale';
import { describe, expect, it } from 'vitest';

describe('Locale', () => {
  it('lists the supported locales with their native labels', () => {
    expect(LOCALES).toEqual(['en', 'es', 'eu']);
    expect(LOCALE_LABELS).toEqual({ en: 'English', es: 'Español', eu: 'Euskara' });
  });

  it.each(['en', 'es', 'eu'])('accepts %s', (value) => {
    expect(isLocale(value)).toBe(true);
  });

  it.each(['', 'fr', 'EN', 'en-GB', null, undefined, 1])('rejects %j', (value) => {
    expect(isLocale(value)).toBe(false);
  });
});
