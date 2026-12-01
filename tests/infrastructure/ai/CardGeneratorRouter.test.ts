import type { ICardGeneratorService } from '@domain/ai-generation/services/ICardGeneratorService';
import { type AIModelId, createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { CardGeneratorRouter } from '@infrastructure/ai/CardGeneratorRouter';
import { AIGenerationError } from '@shared/errors/AppError';
import { describe, expect, it, vi } from 'vitest';

const workflow = (aiModel: AIModelId) =>
  createWorkflow({
    theme: 'Spanish',
    topics: [],
    instructions: '',
    quantity: 4,
    includeImages: false,
    aiModel,
  });

describe('CardGeneratorRouter', () => {
  it('delegates to the client of the workflow model with every argument', async () => {
    const result = [{ front: 'a', back: 'b' }];
    const gemini = { generate: vi.fn(async () => result) };
    const openai = { generate: vi.fn() };
    const router = new CardGeneratorRouter({
      gemini,
      openai,
      anthropic: { generate: vi.fn() },
    } as Record<AIModelId, ICardGeneratorService>);
    const wf = workflow('gemini');
    const existing = [{ front: 'x', back: 'y' }];

    expect(await router.generate(wf, 3, existing)).toBe(result);
    expect(gemini.generate).toHaveBeenCalledWith(wf, 3, existing);
    expect(openai.generate).not.toHaveBeenCalled();
  });

  it('fails clearly when no client is wired for the model', () => {
    const router = new CardGeneratorRouter({} as Record<AIModelId, ICardGeneratorService>);
    expect(() => router.generate(workflow('openai'), 3)).toThrow(AIGenerationError);
    expect(() => router.generate(workflow('openai'), 3)).toThrow(
      'No generator client wired for model "openai"',
    );
  });
});
