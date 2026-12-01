import { createCard } from '@domain/study/entities/Card';
import { createIssue } from '@domain/study/entities/CardIssue';
import type { AIModelId } from '@domain/study/value-objects/StudyWorkflow';
import { IssueResolverRouter } from '@infrastructure/ai/IssueResolverRouter';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { InvalidAIResponseError, MissingApiKeyError } from '@shared/errors/AppError';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const keys = (present: AIModelId[]): IApiKeyStorage => ({
  get: (model) => (present.includes(model) ? 'k' : null),
  set: () => {},
  clear: () => {},
});

const card = createCard({ front: 'Foo', back: 'Baz' });
const issue = createIssue({ type: 'typo', description: 'x' });

const replies: Record<AIModelId, (text: string) => unknown> = {
  gemini: (text) => ({ candidates: [{ content: { parts: [{ text }] } }] }),
  openai: (text) => ({ choices: [{ message: { content: text } }] }),
  anthropic: (text) => ({ content: [{ type: 'text', text }] }),
};

const hosts: Record<AIModelId, string> = {
  gemini: 'generativelanguage.googleapis.com',
  openai: 'api.openai.com',
  anthropic: 'api.anthropic.com',
};

let sent: Array<{ url: string; body: Record<string, unknown> }>;

function stub(model: AIModelId, text: string): void {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(init.body as string) });
    return new Response(JSON.stringify(replies[model](text)), { status: 200 });
  });
}

function resolve(model: AIModelId, text: string) {
  stub(model, text);
  return new IssueResolverRouter(keys(['gemini', 'openai', 'anthropic'])).resolve(
    model,
    card,
    issue,
  );
}

beforeEach(() => {
  sent = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('IssueResolverRouter', () => {
  it.each(['gemini', 'openai', 'anthropic'] as const)(
    'sends %s requests to that provider only, at low temperature',
    async (model) => {
      await resolve(model, '{"front":"F","back":"B"}');
      expect(sent).toHaveLength(1);
      expect(new URL(sent[0]?.url ?? '').host).toBe(hosts[model]);
      const body = sent[0]?.body as Record<string, unknown>;
      const temperature =
        model === 'gemini'
          ? (body.generationConfig as { temperature: number }).temperature
          : body.temperature;
      expect(temperature).toBe(0.4);
      expect(JSON.stringify(body)).toContain('Foo');
    },
  );

  it.each(['gemini', 'openai', 'anthropic'] as const)(
    'refuses %s without a stored key before any request',
    async (model) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const router = new IssueResolverRouter(keys([]));
      const err = (await router.resolve(model, card, issue).catch((e: unknown) => e)) as Error;
      expect(err).toBeInstanceOf(MissingApiKeyError);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('returns the proposal with a trimmed rationale', async () => {
    expect(await resolve('openai', '{"front":" F ","back":" B ","rationale":" why "}')).toEqual({
      proposedFront: 'F',
      proposedBack: 'B',
      rationale: 'why',
    });
  });

  it('digs the object out of surrounding prose', async () => {
    expect(await resolve('anthropic', 'Sure:\n```json\n{"front":"F","back":"B"}\n```')).toEqual({
      proposedFront: 'F',
      proposedBack: 'B',
    });
  });

  it.each([
    ['a missing back', '{"front":"F"}', /missing front or back/],
    ['a missing front', '{"back":"B"}', /missing front or back/],
    ['a quoted string with only a closing brace', '"x}"', /not a JSON object/],
    ['a quoted string with braces reversed', '"} {"', /not a JSON object/],
  ])('rejects %s', async (_, text, message) => {
    const err = (await resolve('gemini', text).catch((e: unknown) => e)) as InvalidAIResponseError;
    expect(err).toBeInstanceOf(InvalidAIResponseError);
    expect(err.provider).toBe('gemini');
    expect(err.message).toMatch(message);
  });
});
