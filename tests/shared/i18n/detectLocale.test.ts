import { detectLocale } from '@shared/i18n/detectLocale';
import { afterEach, describe, expect, it, vi } from 'vitest';

function stubNavigator(value: unknown) {
  vi.stubGlobal('navigator', value);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('detectLocale', () => {
  it.each([
    ['es-ES', ['es-ES'], 'es'],
    ['EU', ['EU'], 'eu'],
    ['en-GB', ['en-GB'], 'en'],
    ['fr-FR', ['fr-FR', 'eu-ES'], 'eu'],
    ['fr-FR', ['fr-FR', 'de-DE'], 'en'],
  ])('language %s with languages %j gives %s', (language, languages, expected) => {
    stubNavigator({ language, languages });
    expect(detectLocale()).toBe(expected);
  });

  it('works with only navigator.language when languages is missing', () => {
    stubNavigator({ language: 'es-ES' });
    expect(detectLocale()).toBe('es');
  });

  it('skips an undefined navigator.language and reads languages', () => {
    stubNavigator({ language: undefined, languages: ['eu'] });
    expect(detectLocale()).toBe('eu');
  });

  it('defaults to en without a navigator', () => {
    stubNavigator(undefined);
    expect(detectLocale()).toBe('en');
  });
});
