import { MODEL_OPTIONS } from '@presentation/components/modelOptions';
import { describe, expect, it } from 'vitest';

describe('MODEL_OPTIONS', () => {
  it('offers every provider once, in display order, with its label', () => {
    expect(MODEL_OPTIONS.map(({ id, label }) => ({ id, label }))).toEqual([
      { id: 'gemini', label: 'Gemini' },
      { id: 'anthropic', label: 'Claude' },
      { id: 'openai', label: 'OpenAI' },
    ]);
  });

  it('describes each provider with a non-empty hint', () => {
    for (const option of MODEL_OPTIONS) expect(option.hint.trim()).not.toBe('');
  });
});
