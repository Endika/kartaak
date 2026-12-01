import { createCard } from '@domain/study/entities/Card';
import { type CardIssueType, createIssue } from '@domain/study/entities/CardIssue';
import { buildIssueResolverPrompt } from '@infrastructure/ai/clients/prompts/issueResolverPrompt';
import { describe, expect, it } from 'vitest';

const card = createCard({ front: 'Capital of France?', back: 'Lyon' });
const prompt = (type: CardIssueType, description: string) =>
  buildIssueResolverPrompt(card, createIssue({ type, description }));

describe('buildIssueResolverPrompt', () => {
  it('shows the card sides', () => {
    const lines = prompt('incorrect', 'x').split('\n');
    expect(lines).toContain('  front: Capital of France?');
    expect(lines).toContain('  back:  Lyon');
  });

  it('gives each issue type its own label', () => {
    const types: CardIssueType[] = ['incorrect', 'confusing', 'typo', 'difficulty', 'other'];
    const labels = types.map((type) =>
      prompt(type, 'x')
        .split('\n')
        .find((l) => l.startsWith('Reported issue type: ')),
    );
    expect(new Set(labels).size).toBe(types.length);
    for (const label of labels) expect(label).not.toMatch(/undefined|: $/);
  });

  it('includes the trimmed description, or (none) when blank', () => {
    const raw = (description: string) =>
      buildIssueResolverPrompt(card, {
        ...createIssue({ type: 'typo', description: 'x' }),
        description,
      });
    expect(raw('  wrong accent  ').split('\n')).toContain(
      'Reported issue description: wrong accent',
    );
    expect(raw('   ').split('\n')).toContain('Reported issue description: (none)');
  });
});
