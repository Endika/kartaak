import { callAnthropic, callGemini, callOpenAI } from '@infrastructure/ai/providerCalls';
import {
  EmptyAIResponseError,
  InvalidApiKeyError,
  NetworkError,
  ProviderUnavailableError,
  RateLimitError,
} from '@shared/errors/AppError';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'secret-key-123';

interface Sent {
  url: string;
  init: RequestInit;
  body: Record<string, unknown>;
}

let sent: Sent[];

function stubFetch(status: number, body: unknown): void {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push({ url, init, body: JSON.parse(init.body as string) });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  });
}

const providers = {
  gemini: {
    ok: { candidates: [{ content: { parts: [{ text: 'hi' }] } }] },
    empty: { candidates: [] },
    call: () => callGemini({ apiKey: KEY, prompt: 'P', temperature: 0.3 }),
  },
  openai: {
    ok: { choices: [{ message: { content: 'hi' } }] },
    empty: { choices: [{ message: { content: '' } }] },
    call: () => callOpenAI({ apiKey: KEY, prompt: 'P', system: 'S', temperature: 0.3 }),
  },
  anthropic: {
    ok: {
      content: [
        { type: 'thinking', text: 'no' },
        { type: 'text', text: 'hi' },
      ],
    },
    empty: { content: [{ type: 'thinking', text: 'no' }] },
    call: () =>
      callAnthropic({ apiKey: KEY, prompt: 'P', system: 'S', temperature: 0.3, maxTokens: 77 }),
  },
};

beforeEach(() => {
  sent = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(Object.entries(providers))('%s call', (provider, { ok, empty, call }) => {
  it('posts JSON once and returns the reply text', async () => {
    stubFetch(200, ok);
    expect(await call()).toBe('hi');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.init.method).toBe('POST');
    expect(sent[0]?.init.headers).toMatchObject({ 'content-type': 'application/json' });
  });

  it('sends the key to its own provider only', async () => {
    stubFetch(200, ok);
    await call();
    const hosts = {
      gemini: 'generativelanguage.googleapis.com',
      openai: 'api.openai.com',
      anthropic: 'api.anthropic.com',
    };
    expect(new URL(sent[0]?.url ?? '').host).toBe(hosts[provider as keyof typeof hosts]);
    expect(JSON.stringify(sent[0]?.body)).not.toContain(KEY);
  });

  it('puts the prompt in the request and the temperature as given', async () => {
    stubFetch(200, ok);
    await call();
    const body = JSON.stringify(sent[0]?.body);
    expect(body).toContain('"P"');
    expect(body).toContain('0.3');
  });

  it('reports an empty reply', async () => {
    stubFetch(200, empty);
    await expect(call()).rejects.toBeInstanceOf(EmptyAIResponseError);
  });

  it('reports an empty reply when the body is not JSON', async () => {
    stubFetch(200, 'nope');
    await expect(call()).rejects.toBeInstanceOf(EmptyAIResponseError);
  });

  it.each([
    [401, InvalidApiKeyError],
    [429, RateLimitError],
    [500, ProviderUnavailableError],
  ])('maps HTTP %i to its error', async (status, errorClass) => {
    stubFetch(status, { error: {} });
    await expect(call()).rejects.toBeInstanceOf(errorClass);
  });

  it('keeps the reported provider on errors', async () => {
    stubFetch(500, {});
    const err = (await call().catch((e: unknown) => e)) as ProviderUnavailableError;
    expect(err.provider).toBe(provider);
  });
});

describe.each([
  [
    'gemini',
    [
      {},
      { candidates: [] },
      { candidates: [{}] },
      { candidates: [{ content: {} }] },
      { candidates: [{ content: { parts: [] } }] },
    ],
  ],
  ['openai', [{}, { choices: [] }, { choices: [{}] }, { choices: [{ message: {} }] }]],
  ['anthropic', [{}, { content: [] }]],
] as const)('%s partial replies', (provider, bodies) => {
  it.each(bodies)('count as empty: %j', async (body) => {
    stubFetch(200, body);
    await expect(providers[provider].call()).rejects.toBeInstanceOf(EmptyAIResponseError);
  });
});

describe('provider request shapes', () => {
  it('gemini puts the key in the query, encoded, and no auth header', async () => {
    stubFetch(200, providers.gemini.ok);
    await callGemini({ apiKey: 'a b&c', prompt: 'P', temperature: 0.3 });
    expect(sent[0]?.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=a%20b%26c',
    );
    expect(sent[0]?.init.headers).toEqual({ 'content-type': 'application/json' });
    expect(sent[0]?.body).toEqual({
      contents: [{ role: 'user', parts: [{ text: 'P' }] }],
      generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
    });
  });

  it('openai uses a bearer header and a JSON-object chat request', async () => {
    stubFetch(200, providers.openai.ok);
    await providers.openai.call();
    expect(sent[0]?.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(sent[0]?.init.headers).toEqual({
      'content-type': 'application/json',
      authorization: `Bearer ${KEY}`,
    });
    expect(sent[0]?.body).toEqual({
      model: 'gpt-6-luna',
      reasoning_effort: 'none',
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'S' },
        { role: 'user', content: 'P' },
      ],
    });
  });

  it('anthropic uses its key header, version and browser-access flag', async () => {
    stubFetch(200, providers.anthropic.ok);
    await providers.anthropic.call();
    expect(sent[0]?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(sent[0]?.init.headers).toEqual({
      'content-type': 'application/json',
      'x-api-key': KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    });
    expect(sent[0]?.body).toEqual({
      model: 'claude-haiku-4-5',
      max_tokens: 77,
      temperature: 0.3,
      system: 'S',
      messages: [{ role: 'user', content: 'P' }],
    });
  });
});

describe('fetch failures', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
  });

  it.each(['gemini', 'anthropic'] as const)('%s reports a network error', async (provider) => {
    const err = (await providers[provider].call().catch((e: unknown) => e)) as NetworkError;
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.provider).toBe(provider);
  });

  it('openai probes the key before calling it a network error', async () => {
    await expect(providers.openai.call()).rejects.toBeInstanceOf(NetworkError);
  });
});
