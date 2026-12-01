import {
  applyReview,
  attachIssue,
  type Card,
  type CardStatus,
  createCard,
  editCardContent,
  pendingIssueCount,
  type ReviewResult,
  updateIssueInCard,
} from '@domain/study/entities/Card';
import { createIssue, dismissIssue, resolveIssue } from '@domain/study/entities/CardIssue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function newCard(): Card {
  return createCard({ front: '  Capital of France  ', back: '  Paris  ' });
}

describe('Card.createCard', () => {
  it('trims front and back and initialises counters', () => {
    const card = newCard();
    expect(card.front).toBe('Capital of France');
    expect(card.back).toBe('Paris');
    expect(card.status).toBe('new');
    expect(card.reviewCount).toBe(0);
    expect(card.correctCount).toBe(0);
    expect(card.lastReviewedAt).toBeNull();
    expect(card.nextReviewAt).toBeNull();
    expect(card.isEdited).toBe(false);
  });
});

describe('Card.applyReview', () => {
  it('moves new → learning on correct and schedules next review', () => {
    const reviewed = applyReview(newCard(), 'correct');
    expect(reviewed.status).toBe('learning');
    expect(reviewed.reviewCount).toBe(1);
    expect(reviewed.correctCount).toBe(1);
    expect(reviewed.lastReviewedAt).not.toBeNull();
    expect(reviewed.nextReviewAt).not.toBeNull();
  });

  it('moves learning → learned after a second correct', () => {
    const first = applyReview(newCard(), 'correct');
    const second = applyReview(first, 'correct');
    expect(second.status).toBe('learned');
    expect(second.correctCount).toBe(2);
    expect(second.reviewCount).toBe(2);
  });

  it('demotes learned → learning on incorrect without losing correctCount', () => {
    const c1 = applyReview(newCard(), 'correct');
    const c2 = applyReview(c1, 'correct'); // learned
    const c3 = applyReview(c2, 'incorrect');
    expect(c3.status).toBe('learning');
    expect(c3.correctCount).toBe(2);
    expect(c3.reviewCount).toBe(3);
  });

  it('treats partial as learning regardless of previous status', () => {
    const c1 = applyReview(newCard(), 'correct');
    const c2 = applyReview(c1, 'correct'); // learned
    const c3 = applyReview(c2, 'partial');
    expect(c3.status).toBe('learning');
    expect(c3.correctCount).toBe(2); // partial does not bump correct
  });
});

describe('Card.editCardContent', () => {
  it('trims content and marks the card as edited', () => {
    const edited = editCardContent(newCard(), '  new front  ', '  new back  ');
    expect(edited.front).toBe('new front');
    expect(edited.back).toBe('new back');
    expect(edited.isEdited).toBe(true);
  });
});

describe('Card issues', () => {
  it('counts only pending issues', () => {
    const card = attachIssue(newCard(), createIssue({ type: 'typo', description: 'fix it' }));
    expect(pendingIssueCount(card)).toBe(1);
  });

  it('updateIssueInCard replaces by id without touching others', () => {
    const issueA = createIssue({ type: 'typo', description: 'a' });
    const issueB = createIssue({ type: 'confusing', description: 'b' });
    const withTwo = attachIssue(attachIssue(newCard(), issueA), issueB);
    const resolved = { ...issueA, status: 'resolved' as const };
    const updated = updateIssueInCard(withTwo, resolved);
    expect(updated.issues).toHaveLength(2);
    expect(updated.issues?.find((i) => i.id === issueA.id)?.status).toBe('resolved');
    expect(updated.issues?.find((i) => i.id === issueB.id)?.status).toBe('pending');
    expect(pendingIssueCount(updated)).toBe(1);
  });
});

describe('Card.createCard optional image', () => {
  it('keeps the image url only when one is given', () => {
    expect(createCard({ front: 'f', back: 'b', imageUrl: 'https://x/y.png' }).imageUrl).toBe(
      'https://x/y.png',
    );
    expect('imageUrl' in createCard({ front: 'f', back: 'b' })).toBe(false);
    expect('imageUrl' in createCard({ front: 'f', back: 'b', imageUrl: '' })).toBe(false);
  });
});

describe('Card.applyReview transitions and schedule', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-10T12:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each<[CardStatus, ReviewResult, CardStatus, string]>([
    ['new', 'correct', 'learning', '2026-03-13T12:00:00.000Z'],
    ['new', 'partial', 'learning', '2026-03-13T12:00:00.000Z'],
    ['new', 'incorrect', 'learning', '2026-03-13T12:00:00.000Z'],
    ['learning', 'correct', 'learned', '2026-03-17T12:00:00.000Z'],
    ['learning', 'partial', 'learning', '2026-03-13T12:00:00.000Z'],
    ['learning', 'incorrect', 'learning', '2026-03-13T12:00:00.000Z'],
    ['learned', 'correct', 'learned', '2026-03-17T12:00:00.000Z'],
    ['learned', 'partial', 'learning', '2026-03-13T12:00:00.000Z'],
    ['learned', 'incorrect', 'learning', '2026-03-13T12:00:00.000Z'],
  ])('%s + %s becomes %s and is due at %s', (from, result, to, due) => {
    const reviewed = applyReview({ ...newCard(), status: from }, result);
    expect(reviewed.status).toBe(to);
    expect(reviewed.lastReviewedAt).toBe('2026-03-10T12:00:00.000Z');
    expect(reviewed.nextReviewAt).toBe(due);
  });
});

describe('Card issues edge cases', () => {
  it('attachIssue appends after the existing issues', () => {
    const a = createIssue({ type: 'typo', description: 'a' });
    const b = createIssue({ type: 'typo', description: 'b' });
    expect(attachIssue(attachIssue(newCard(), a), b).issues).toEqual([a, b]);
  });

  it('cards without an issues list are treated as having none', () => {
    const card = newCard();
    delete card.issues;
    expect(pendingIssueCount(card)).toBe(0);
    expect(updateIssueInCard(card, createIssue({ type: 'typo', description: 'a' })).issues).toEqual(
      [],
    );
    const issue = createIssue({ type: 'typo', description: 'a' });
    expect(attachIssue(card, issue).issues).toEqual([issue]);
  });

  it('does not count resolved or dismissed issues as pending', () => {
    const pending = createIssue({ type: 'typo', description: 'a' });
    const resolved = resolveIssue(createIssue({ type: 'typo', description: 'b' }));
    const dismissed = dismissIssue(createIssue({ type: 'typo', description: 'c' }));
    const card = [pending, resolved, dismissed].reduce(attachIssue, newCard());
    expect(pendingIssueCount(card)).toBe(1);
  });
});
