import {
  AIGenerationError,
  AppError,
  EmptyAIResponseError,
  GeminiAccessError,
  InvalidAIResponseError,
  InvalidApiKeyError,
  MissingApiKeyError,
  NetworkError,
  ProviderUnavailableError,
  RateLimitError,
  ValidationError,
} from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';

const cause = new Error('root cause');

describe('AppError hierarchy', () => {
  it('AppError carries message and cause', () => {
    const error = new AppError('boom', cause);
    expect(error).toMatchObject({ name: 'AppError', message: 'boom', cause });
  });

  it('ValidationError is an AppError that keeps its message', () => {
    const error = new ValidationError('bad input');
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ name: 'ValidationError', message: 'bad input' });
  });

  it('AIGenerationError is an AppError that keeps message and cause', () => {
    const error = new AIGenerationError('no luck', cause);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ name: 'AIGenerationError', message: 'no luck', cause });
  });
});

describe('typed AI errors', () => {
  it.each([
    ['MissingApiKeyError', new MissingApiKeyError('openai')],
    ['InvalidApiKeyError', new InvalidApiKeyError('openai', cause)],
    ['RateLimitError', new RateLimitError('openai', cause)],
    ['ProviderUnavailableError', new ProviderUnavailableError('openai', 503, cause)],
    ['NetworkError', new NetworkError('openai', cause)],
    ['InvalidAIResponseError', new InvalidAIResponseError('openai', 'not json', cause)],
    ['EmptyAIResponseError', new EmptyAIResponseError('openai')],
  ])('%s is a named AIGenerationError for its provider', (name, error) => {
    expect(error).toBeInstanceOf(AIGenerationError);
    expect(error.name).toBe(name);
    expect(error.provider).toBe('openai');
    expect(error.message).toContain('openai');
  });

  it.each([
    new InvalidApiKeyError('openai', cause),
    new RateLimitError('openai', cause),
    new ProviderUnavailableError('openai', 503, cause),
    new NetworkError('openai', cause),
    new InvalidAIResponseError('openai', 'not json', cause),
    new GeminiAccessError('keyRestricted', cause),
  ])('$name keeps its cause', (error) => {
    expect(error.cause).toBe(cause);
  });

  it('ProviderUnavailableError exposes the HTTP status', () => {
    const error = new ProviderUnavailableError('anthropic', 529);
    expect(error.status).toBe(529);
    expect(error.message).toContain('529');
  });

  it('InvalidAIResponseError mentions the detail', () => {
    expect(new InvalidAIResponseError('gemini', 'missing cards').message).toContain(
      'missing cards',
    );
  });

  it.each(['serviceBlocked', 'serviceDisabled', 'billingDisabled', 'keyRestricted'] as const)(
    'GeminiAccessError(%s) exposes its reason and the gemini provider',
    (reason) => {
      const error = new GeminiAccessError(reason);
      expect(error).toBeInstanceOf(AIGenerationError);
      expect(error).toMatchObject({ name: 'GeminiAccessError', provider: 'gemini', reason });
      expect(error.message).toContain(reason);
    },
  );
});
