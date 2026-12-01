import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { OpenAICardGeneratorClient } from '@infrastructure/ai/clients/OpenAICardGeneratorClient';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { InvalidAIResponseError, MissingApiKeyError } from '@shared/errors/AppError';
import { afterEach, describe, expect, it, vi } from 'vitest';

const keys = (key: string | null): IApiKeyStorage => ({
  get: (model) => (model === 'openai' ? key : null),
  set: () => {},
  clear: () => {},
});

const workflow = createWorkflow({
  theme: 'Spanish',
  topics: [],
  instructions: '',
  quantity: 4,
  includeImages: false,
  aiModel: 'openai',
});

let body: Record<string, unknown>;

function stubReply(content: string): void {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    body = JSON.parse(init.body as string);
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
  });
}

function generate(content: string) {
  stubReply(content);
  return new OpenAICardGeneratorClient(keys('k')).generate(workflow, 4, [
    { front: 'seen', back: 'seen' },
  ]);
}

const card = { front: 'Hola', back: 'Hello' };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OpenAICardGeneratorClient', () => {
  it('refuses to call without a stored key', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      new OpenAICardGeneratorClient(keys(null)).generate(workflow, 4),
    ).rejects.toBeInstanceOf(MissingApiKeyError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks for the cards and reads the cards object', async () => {
    expect(await generate(JSON.stringify({ cards: [card] }))).toEqual([card]);
    expect(body.temperature).toBe(0.7);
    expect(JSON.stringify(body.messages)).toContain('seen');
  });

  it('also accepts a bare array', async () => {
    expect(await generate(JSON.stringify([card]))).toEqual([card]);
  });

  it.each([
    ['not JSON', 'nope', /not valid JSON/],
    ['an object without cards', '{"other":[]}', /did not contain a cards array/],
    ['cards that is not an array', '{"cards":"x"}', /did not contain a cards array/],
    ['null', 'null', /did not contain a cards array/],
    ['an empty array', '[]', /did not contain a cards array/],
    ['cards with nothing usable', '{"cards":[{"front":"x"}]}', /no usable cards/],
  ])('rejects %s', async (_, content, message) => {
    const err = (await generate(content).catch((e: unknown) => e)) as InvalidAIResponseError;
    expect(err).toBeInstanceOf(InvalidAIResponseError);
    expect(err.message).toMatch(message);
    expect(err.provider).toBe('openai');
  });

  it('sends no already-existing section when none are given', async () => {
    stubReply('{"cards":[{"front":"a","back":"b"}]}');
    await new OpenAICardGeneratorClient(keys('k')).generate(workflow, 4);
    expect(JSON.stringify(body)).not.toContain('AVOID');
    expect(JSON.stringify(body)).not.toContain('Stryker');
  });
});
