import {
  mapFetchFailure,
  mapHttpError,
  mapOpenAIFetchFailure,
  safeJson,
} from '@infrastructure/ai/errors';
import {
  GeminiAccessError,
  InvalidApiKeyError,
  NetworkError,
  ProviderUnavailableError,
  RateLimitError,
} from '@shared/errors/AppError';
import { afterEach, describe, expect, it, vi } from 'vitest';

const status = (code: number) => ({ status: code }) as Response;
const reasonBody = (reason: unknown) => ({ error: { details: [{ reason }] } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mapHttpError', () => {
  it.each([401, 403])('maps %i to an invalid key for any provider', (code) => {
    expect(mapHttpError('openai', status(code), null)).toBeInstanceOf(InvalidApiKeyError);
    expect(mapHttpError('gemini', status(code), null)).toBeInstanceOf(InvalidApiKeyError);
  });

  it('maps 429 to a rate limit', () => {
    expect(mapHttpError('anthropic', status(429), null)).toBeInstanceOf(RateLimitError);
  });

  it('maps anything else to the provider being unavailable, with its status', () => {
    const err = mapHttpError('openai', status(502), null) as ProviderUnavailableError;
    expect(err).toBeInstanceOf(ProviderUnavailableError);
    expect(err.status).toBe(502);
  });

  it('reads Google reasons only for gemini', () => {
    expect(mapHttpError('gemini', status(400), reasonBody('API_KEY_INVALID'))).toBeInstanceOf(
      InvalidApiKeyError,
    );
    expect(mapHttpError('openai', status(400), reasonBody('API_KEY_INVALID'))).toBeInstanceOf(
      ProviderUnavailableError,
    );
    expect(mapHttpError('openai', status(400), reasonBody('SERVICE_DISABLED'))).toBeInstanceOf(
      ProviderUnavailableError,
    );
  });

  it('lets a Google access reason win over the status', () => {
    const err = mapHttpError('gemini', status(429), reasonBody('SERVICE_DISABLED'));
    expect(err).toBeInstanceOf(GeminiAccessError);
  });

  it('falls back to the status for an unknown Google reason', () => {
    expect(mapHttpError('gemini', status(429), reasonBody('SOMETHING_NEW'))).toBeInstanceOf(
      RateLimitError,
    );
  });

  it.each([
    ['null body', null],
    ['no error', {}],
    ['error without details', { error: {} }],
    ['details not an array', { error: { details: 'x' } }],
    ['null detail', { error: { details: [null] } }],
    ['non-string reason', reasonBody(42)],
  ])('ignores a malformed Google body: %s', (_, body) => {
    expect(mapHttpError('gemini', status(400), body)).toBeInstanceOf(ProviderUnavailableError);
  });

  it('skips details without a reason and uses the first string one', () => {
    const body = { error: { details: [{ reason: 1 }, null, { reason: 'BILLING_DISABLED' }] } };
    expect(mapHttpError('gemini', status(403), body)).toBeInstanceOf(GeminiAccessError);
  });
});

describe('mapFetchFailure', () => {
  it('wraps the cause in a network error for the provider', () => {
    const cause = new TypeError('boom');
    const err = mapFetchFailure('gemini', cause);
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.provider).toBe('gemini');
    expect(err.cause).toBe(cause);
  });
});

describe('mapOpenAIFetchFailure', () => {
  it('probes /v1/models with the key as a bearer token', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await mapOpenAIFetchFailure('sk-probe', new Error('x'));
    expect(fetchMock).toHaveBeenCalledWith('https://api.openai.com/v1/models', {
      headers: { authorization: 'Bearer sk-probe' },
    });
  });

  it.each([401, 403])('reports an invalid key when the probe answers %i', async (code) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: code }));
    expect(await mapOpenAIFetchFailure('k', new Error('x'))).toBeInstanceOf(InvalidApiKeyError);
  });

  it('reports a network error for openai otherwise', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 500 }));
    const err = (await mapOpenAIFetchFailure('k', new Error('x'))) as NetworkError;
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.provider).toBe('openai');
  });

  it('reports a network error when the probe itself fails', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('offline');
    });
    expect(await mapOpenAIFetchFailure('k', new Error('x'))).toBeInstanceOf(NetworkError);
  });
});

describe('safeJson', () => {
  it('parses a JSON body', async () => {
    expect(await safeJson(new Response('{"a":1}'))).toEqual({ a: 1 });
  });

  it('returns null for a body that is not JSON', async () => {
    expect(await safeJson(new Response('<html>'))).toBeNull();
  });
});
