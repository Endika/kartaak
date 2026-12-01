import { aiErrorMessage } from '@presentation/aiErrorMessage';
import {
  AIGenerationError,
  EmptyAIResponseError,
  GeminiAccessError,
  type GeminiAccessReason,
  InvalidAIResponseError,
  InvalidApiKeyError,
  MissingApiKeyError,
  NetworkError,
  ProviderUnavailableError,
  RateLimitError,
} from '@shared/errors/AppError';
import { I18n, type ILocalePreference, LOCALES, type Locale } from '@shared/i18n';
import { describe, expect, it } from 'vitest';

class NoPreference implements ILocalePreference {
  load(): Locale | null {
    return null;
  }
  save(): void {}
}

const REASONS: GeminiAccessReason[] = [
  'serviceBlocked',
  'serviceDisabled',
  'billingDisabled',
  'keyRestricted',
];

describe.each(LOCALES)('aiErrorMessage for Gemini access errors (%s)', (locale) => {
  const i18n = new I18n(locale, new NoPreference());
  const messages = REASONS.map((reason) =>
    aiErrorMessage(new GeminiAccessError(reason), i18n, 'app.somethingWentWrong'),
  );

  it('gives each cause its own translated message', () => {
    for (const message of messages) {
      expect(message).not.toMatch(/^error\.ai\./);
      expect(message).not.toBe(i18n.t('app.somethingWentWrong'));
    }
    expect(new Set(messages).size).toBe(REASONS.length);
  });

  it('points to the Google Cloud console where the fix lives', () => {
    const [blocked, disabled, billing, restricted] = messages;
    expect(blocked).toContain('aistudio.google.com/app/apikey');
    expect(disabled).toContain('console.cloud.google.com/apis/library/generativelanguage');
    expect(billing).toContain('console.cloud.google.com/billing');
    expect(restricted).toContain('console.cloud.google.com/apis/credentials');
  });
});

describe('aiErrorMessage per error kind', () => {
  const i18n = {
    t: (key: string, vars?: object) => `${key}|${JSON.stringify(vars ?? {})}`,
  } as I18n;
  const message = (err: unknown) => aiErrorMessage(err, i18n, 'fallback.key');

  it.each([
    [new MissingApiKeyError('openai'), 'error.ai.missingKey|{"provider":"openai"}'],
    [new InvalidApiKeyError('gemini'), 'error.ai.invalidKey|{"provider":"gemini"}'],
    [new GeminiAccessError('billingDisabled'), 'error.ai.gemini.billingDisabled|{}'],
    [new RateLimitError('anthropic'), 'error.ai.rateLimit|{"provider":"anthropic"}'],
    [
      new ProviderUnavailableError('openai', 503),
      'error.ai.providerUnavailable|{"provider":"openai","status":503}',
    ],
    [new NetworkError('gemini'), 'error.ai.network|{"provider":"gemini"}'],
    [new InvalidAIResponseError('openai', 'bad'), 'error.ai.invalidResponse|{"provider":"openai"}'],
    [new EmptyAIResponseError('anthropic'), 'error.ai.empty|{"provider":"anthropic"}'],
    [new AIGenerationError('All were Duplicates'), 'error.ai.allDuplicates|{}'],
    [new AIGenerationError('The model returned No Cards'), 'error.ai.noCards|{}'],
    [new AIGenerationError('no cards at all'), 'error.ai.noCards|{}'],
    [new AIGenerationError('something else'), 'something else'],
    [new Error('plain'), 'plain'],
    [new Error('duplicates found'), 'duplicates found'],
    [new Error('no cards'), 'no cards'],
    ['not an error', 'fallback.key|{}'],
  ])('maps %s', (err, expected) => {
    expect(message(err)).toBe(expected);
  });
});
