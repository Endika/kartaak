import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { buildCardPrompt } from '@infrastructure/ai/clients/prompts/cardPrompt';
import { describe, expect, it } from 'vitest';

const workflow = (over: { topics?: string[]; instructions?: string; images?: boolean } = {}) =>
  createWorkflow({
    theme: 'Spanish verbs',
    topics: over.topics ?? [],
    instructions: over.instructions ?? '',
    quantity: 10,
    includeImages: over.images ?? false,
    aiModel: 'gemini',
  });

const lines = (prompt: string) => prompt.split('\n');

describe('buildCardPrompt', () => {
  it('puts the theme on its own line', () => {
    expect(lines(buildCardPrompt(workflow(), 10))).toContain('Theme: Spanish verbs');
  });

  it('lists the topics, or says none were given', () => {
    expect(buildCardPrompt(workflow({ topics: ['past', 'future'] }), 10)).toContain(
      'Subtopics: past, future',
    );
    const none = buildCardPrompt(workflow(), 10);
    expect(none).toContain('Subtopics: (none specified');
    expect(none).not.toContain('Subtopics: past');
  });

  it('uses the trimmed user instructions, or a default when blank', () => {
    expect(lines(buildCardPrompt({ ...workflow(), instructions: '  cloze only  ' }, 10))).toContain(
      'Generation instructions from the user: cloze only',
    );
    const blank = buildCardPrompt({ ...workflow(), instructions: '   ' }, 10);
    expect(blank).toContain('Generation instructions from the user: No specific format');
  });

  it('asks for images only when the workflow includes them', () => {
    expect(buildCardPrompt(workflow({ images: true }), 10)).toContain('Wikimedia Commons');
    const without = buildCardPrompt(workflow(), 10);
    expect(without).toContain('Do NOT include an "imageUrl" field.');
    expect(without).not.toContain('Wikimedia Commons');
  });

  it('asks for the full count when it equals the quantity', () => {
    const prompt = buildCardPrompt(workflow(), 10);
    expect(lines(prompt)).toContain('Generate exactly 10 flashcards.');
    expect(prompt).not.toContain('PREVIEW');
  });

  it('asks for a preview slice when fewer cards than the quantity are requested', () => {
    const prompt = buildCardPrompt(workflow(), 3);
    expect(prompt).toContain('Generate exactly 3 flashcards as a REPRESENTATIVE PREVIEW');
    expect(prompt).toContain('full batch of 10 cards');
    expect(prompt).toContain('Pick a slice that spans');
  });

  it('adds no avoid section without existing cards', () => {
    expect(buildCardPrompt(workflow(), 10)).not.toContain('AVOID');
    expect(buildCardPrompt(workflow(), 10, [])).not.toContain('AVOID');
  });

  it('lists existing cards to avoid, front and back', () => {
    const prompt = buildCardPrompt(workflow(), 10, [
      { front: 'hablar', back: 'to speak' },
      { front: 'comer', back: 'to eat' },
    ]);
    expect(prompt).toContain('AVOID THESE');
    expect(lines(prompt)).toContain('  - hablar | to speak');
    expect(lines(prompt)).toContain('  - comer | to eat');
    expect(prompt).not.toContain('more not shown');
  });

  it('shows at most 100 existing cards and counts the rest', () => {
    const existing = Array.from({ length: 103 }, (_, i) => ({ front: `f${i}`, back: `b${i}` }));
    const prompt = buildCardPrompt(workflow(), 10, existing);
    expect(lines(prompt)).toContain('  - f99 | b99');
    expect(prompt).not.toContain('f100 | b100');
    expect(prompt).toContain('and 3 more not shown');
  });

  it('shows exactly 100 existing cards without an overflow note', () => {
    const existing = Array.from({ length: 100 }, (_, i) => ({ front: `f${i}`, back: `b${i}` }));
    const prompt = buildCardPrompt(workflow(), 10, existing);
    expect(prompt).toContain('f99 | b99');
    expect(prompt).not.toContain('more not shown');
  });
});
