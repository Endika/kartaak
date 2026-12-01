import { detectLocale } from '@shared/i18n/detectLocale';
import { afterEach, describe, expect, it, vi } from 'vitest';

function stubNavigator(value: unknown) {
  vi.stubGlobal('navigator', value);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('detectLocale', () => {
  it('skips an undefined navigator.language and reads languages', () => {
    stubNavigator({ language: undefined, languages: ['eu'] });
    expect(detectLocale()).toBe('eu');
  });

  it('defaults to en without a navigator', () => {
    stubNavigator(undefined);
    expect(detectLocale()).toBe('en');
  });
});
