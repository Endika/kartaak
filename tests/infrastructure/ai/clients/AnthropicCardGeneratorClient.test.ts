import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { AnthropicCardGeneratorClient } from '@infrastructure/ai/clients/AnthropicCardGeneratorClient';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { InvalidAIResponseError, MissingApiKeyError } from '@shared/errors/AppError';
import { afterEach, describe, expect, it, vi } from 'vitest';

const keys = (key: string | null): IApiKeyStorage => ({
  get: (model) => (model === 'anthropic' ? key : null),
  set: () => {},
  clear: () => {},
});

const workflow = createWorkflow({
  theme: 'Spanish',
  topics: [],
  instructions: '',
  quantity: 4,
  includeImages: false,
  aiModel: 'anthropic',
});

let body: Record<string, unknown>;

function stubReply(text: string): void {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    body = JSON.parse(init.body as string);
    return new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200 });
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AnthropicCardGeneratorClient', () => {
  it('refuses to call without a stored key', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      new AnthropicCardGeneratorClient(keys(null)).generate(workflow, 4),
    ).rejects.toBeInstanceOf(MissingApiKeyError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks for the cards with room for a full batch and parses the array', async () => {
    stubReply('[{"front":"Hola","back":"Hello"}]');
    const cards = await new AnthropicCardGeneratorClient(keys('k')).generate(workflow, 4, [
      { front: 'seen', back: 'seen' },
    ]);
    expect(cards).toEqual([{ front: 'Hola', back: 'Hello' }]);
    expect(body.max_tokens).toBe(4096);
    expect(body.temperature).toBe(0.7);
    expect(JSON.stringify(body.messages)).toContain('seen');
  });

  it('rejects a reply that is not a card array', async () => {
    stubReply('{"cards":[]}');
    const err = await new AnthropicCardGeneratorClient(keys('k'))
      .generate(workflow, 4)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InvalidAIResponseError);
    expect((err as InvalidAIResponseError).provider).toBe('anthropic');
  });

  it('sends no already-existing section when none are given', async () => {
    stubReply('[{"front":"a","back":"b"}]');
    await new AnthropicCardGeneratorClient(keys('k')).generate(workflow, 4);
    expect(JSON.stringify(body)).not.toContain('AVOID');
    expect(JSON.stringify(body)).not.toContain('Stryker');
  });
});
