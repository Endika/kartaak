import { createCard } from '@domain/study/entities/Card';
import {
  appendCards,
  createStudy,
  recordDailyActivity,
  replaceCard,
} from '@domain/study/entities/Study';
import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { describe, expect, it } from 'vitest';

function someWorkflow() {
  return createWorkflow({
    theme: 'Geography',
    topics: ['Europe', 'Asia'],
    instructions: '',
    quantity: 10,
    includeImages: false,
    aiModel: 'gemini',
  });
}

describe('Study aggregate', () => {
  it('appendCards keeps existing cards and adds new ones in order', () => {
    const a = createCard({ front: 'a', back: 'a' });
    const b = createCard({ front: 'b', back: 'b' });
    const study = createStudy(someWorkflow(), [a]);
    const next = appendCards(study, [b]);
    expect(next.cards.map((c) => c.front)).toEqual(['a', 'b']);
  });
});

describe('Study aggregate targeting', () => {
  it('replaceCard only touches the card with the matching id', () => {
    const first = createCard({ front: 'first', back: 'a' });
    const second = createCard({ front: 'second', back: 'b' });
    const study = createStudy(someWorkflow(), [first, second]);
    const next = replaceCard(study, { ...second, front: 'changed' });
    expect(next.cards[0]).toBe(first);
    expect(next.cards[1]?.front).toBe('changed');
  });

  it('recordDailyActivity only touches the entry of the given day', () => {
    const study = createStudy(someWorkflow(), []);
    const two = recordDailyActivity(
      recordDailyActivity(study, '2026-05-20', { reviewed: 1, learnedTransitions: 1 }),
      '2026-05-21',
      { reviewed: 2, learnedTransitions: 0 },
    );
    const next = recordDailyActivity(two, '2026-05-21', { reviewed: 3, learnedTransitions: 1 });
    expect(next.dailyHistory).toEqual([
      { date: '2026-05-20', reviewed: 1, learnedTransitions: 1 },
      { date: '2026-05-21', reviewed: 5, learnedTransitions: 1 },
    ]);
  });
});
