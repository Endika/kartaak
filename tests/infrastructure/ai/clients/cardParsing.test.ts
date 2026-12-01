import {
  collectCards,
  parseCardsFromArrayText,
  parseJson,
} from '@infrastructure/ai/clients/cardParsing';
import { InvalidAIResponseError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';

describe('parseJson', () => {
  it('parses valid JSON', () => {
    expect(parseJson('openai', '{"a":1}')).toEqual({ a: 1 });
  });

  it('throws an invalid response error carrying the provider and the cause', () => {
    const err = (() => {
      try {
        return parseJson('gemini', '{nope');
      } catch (e) {
        return e as InvalidAIResponseError;
      }
    })() as InvalidAIResponseError;
    expect(err).toBeInstanceOf(InvalidAIResponseError);
    expect(err.provider).toBe('gemini');
    expect(err.cause).toBeInstanceOf(SyntaxError);
  });
});

describe('collectCards', () => {
  it('trims fields and keeps a trimmed image url', () => {
    expect(collectCards('openai', [{ front: ' F ', back: ' B ', imageUrl: ' http://x ' }])).toEqual(
      [{ front: 'F', back: 'B', imageUrl: 'http://x' }],
    );
  });

  it('omits a blank or non-string image url', () => {
    const cards = collectCards('openai', [
      { front: 'a', back: 'b', imageUrl: '   ' },
      { front: 'c', back: 'd', imageUrl: 5 },
    ]);
    expect(cards).toEqual([
      { front: 'a', back: 'b' },
      { front: 'c', back: 'd' },
    ]);
    for (const card of cards) expect(card).not.toHaveProperty('imageUrl');
  });

  it('skips non-objects and cards missing a side, keeping the rest', () => {
    const cards = collectCards('openai', [
      null,
      'text',
      { front: 'only front' },
      { back: 'only back' },
      { front: '  ', back: 'x' },
      { front: 'ok', back: 'ok' },
    ]);
    expect(cards).toEqual([{ front: 'ok', back: 'ok' }]);
  });

  it('coerces numeric sides to strings', () => {
    expect(collectCards('openai', [{ front: 1, back: 2 }])).toEqual([{ front: '1', back: '2' }]);
  });

  it('throws for the provider when nothing is usable', () => {
    expect(() => collectCards('anthropic', [{ front: 'x' }])).toThrow(InvalidAIResponseError);
    expect(() => collectCards('anthropic', [])).toThrow(/no usable cards/);
  });
});

describe('parseCardsFromArrayText', () => {
  const ok = '[{"front":"a","back":"b"}]';

  it('parses a bare array', () => {
    expect(parseCardsFromArrayText('gemini', ok)).toEqual([{ front: 'a', back: 'b' }]);
  });

  it('digs the array out of surrounding prose and fences', () => {
    expect(parseCardsFromArrayText('gemini', `Here:\n\`\`\`json\n${ok}\n\`\`\`\nDone`)).toEqual([
      { front: 'a', back: 'b' },
    ]);
  });

  it('does not slice when the brackets are missing or reversed', () => {
    expect(() => parseCardsFromArrayText('gemini', 'no brackets')).toThrow(/not valid JSON/);
    expect(() => parseCardsFromArrayText('gemini', '] then [')).toThrow(/not valid JSON/);
  });

  it.each([
    ['a closing bracket but no opening one', '"x]"'],
    ['an opening bracket but no closing one', '"[abc"'],
    ['a closing bracket before the opening one', '"] ["'],
  ])('leaves text with %s untouched', (_, text) => {
    const err = (() => {
      try {
        return parseCardsFromArrayText('anthropic', text);
      } catch (e) {
        return e as InvalidAIResponseError;
      }
    })() as InvalidAIResponseError;
    expect(err.message).toMatch(/not a JSON array/);
    expect(err.provider).toBe('anthropic');
  });

  it('does not slice a lone bracket pair of length one', () => {
    expect(() => parseCardsFromArrayText('gemini', '[')).toThrow(/not valid JSON/);
  });

  it('rejects JSON that is not an array', () => {
    expect(() => parseCardsFromArrayText('anthropic', '{"cards":1}')).toThrow(/not a JSON array/);
  });
});
