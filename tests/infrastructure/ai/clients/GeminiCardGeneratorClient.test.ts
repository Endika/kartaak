import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { GeminiCardGeneratorClient } from '@infrastructure/ai/clients/GeminiCardGeneratorClient';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { InvalidAIResponseError, MissingApiKeyError } from '@shared/errors/AppError';
import { afterEach, describe, expect, it, vi } from 'vitest';

const keys = (key: string | null): IApiKeyStorage => ({
  get: (model) => (model === 'gemini' ? key : null),
  set: () => {},
  clear: () => {},
});

const workflow = createWorkflow({
  theme: 'Spanish',
  topics: [],
  instructions: '',
  quantity: 4,
  includeImages: false,
  aiModel: 'gemini',
});

let body: Record<string, unknown>;

function stubReply(text: string): void {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    body = JSON.parse(init.body as string);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), {
      status: 200,
    });
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GeminiCardGeneratorClient', () => {
  it('refuses to call without a stored key', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      new GeminiCardGeneratorClient(keys(null)).generate(workflow, 4),
    ).rejects.toBeInstanceOf(MissingApiKeyError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks for the cards and parses the array', async () => {
    stubReply('[{"front":"Hola","back":"Hello"}]');
    const cards = await new GeminiCardGeneratorClient(keys('k')).generate(workflow, 4, [
      { front: 'seen', back: 'seen' },
    ]);
    expect(cards).toEqual([{ front: 'Hola', back: 'Hello' }]);
    expect(JSON.stringify(body)).toContain('seen');
    expect((body.generationConfig as { temperature: number }).temperature).toBe(0.7);
  });

  it('rejects a reply that is not a card array', async () => {
    stubReply('{"cards":[]}');
    const err = await new GeminiCardGeneratorClient(keys('k'))
      .generate(workflow, 4)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InvalidAIResponseError);
    expect((err as InvalidAIResponseError).provider).toBe('gemini');
  });

  it('sends no already-existing section when none are given', async () => {
    stubReply('[{"front":"a","back":"b"}]');
    await new GeminiCardGeneratorClient(keys('k')).generate(workflow, 4);
    expect(JSON.stringify(body)).not.toContain('AVOID');
    expect(JSON.stringify(body)).not.toContain('Stryker');
  });
});
