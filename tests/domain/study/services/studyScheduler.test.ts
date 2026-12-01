import type { Card } from '@domain/study/entities/Card';
import { createCard } from '@domain/study/entities/Card';
import { createStudy } from '@domain/study/entities/Study';
import { selectStudySession } from '@domain/study/services/studyScheduler';
import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { addDaysIso, nowIso } from '@shared/utils/clock';
import { afterEach, describe, expect, it, vi } from 'vitest';

const noShuffle = <T>(xs: T[]) => xs;

function someStudy(cards: Card[]) {
  const workflow = createWorkflow({
    theme: 'test',
    topics: [],
    instructions: '',
    quantity: 10,
    includeImages: false,
    aiModel: 'gemini',
  });
  return createStudy(workflow, cards);
}

function cardWith(overrides: Partial<Card>): Card {
  return { ...createCard({ front: 'f', back: 'b' }), ...overrides };
}

describe('selectStudySession', () => {
  const now = nowIso();
  const past = addDaysIso(now, -1);
  const future = addDaysIso(now, +1);

  it('orders buckets learning → new → learned-due', () => {
    const learning = cardWith({ front: 'L', status: 'learning', nextReviewAt: past });
    const fresh = cardWith({ front: 'N', status: 'new' });
    const due = cardWith({ front: 'D', status: 'learned', nextReviewAt: past });
    const study = someStudy([fresh, due, learning]); // intentionally reversed

    const { cards } = selectStudySession(study, { now, shuffle: noShuffle });
    expect(cards.map((c) => c.front)).toEqual(['L', 'N', 'D']);
  });

  it('skips learned cards that are not due yet', () => {
    const notDue = cardWith({ front: 'N1', status: 'learned', nextReviewAt: future });
    const fresh = cardWith({ front: 'N2', status: 'new' });
    const study = someStudy([notDue, fresh]);

    const { cards } = selectStudySession(study, { now, shuffle: noShuffle });
    expect(cards.map((c) => c.front)).toEqual(['N2']);
  });

  it('returns allCaughtUp when only non-due learned cards remain', () => {
    const study = someStudy([
      cardWith({ status: 'learned', nextReviewAt: future }),
      cardWith({ status: 'learned', nextReviewAt: future }),
    ]);
    const result = selectStudySession(study, { now, shuffle: noShuffle });
    expect(result.cards).toEqual([]);
    expect(result.allCaughtUp).toBe(true);
  });

  it('does NOT mark allCaughtUp when the deck is empty', () => {
    const result = selectStudySession(someStudy([]), { now, shuffle: noShuffle });
    expect(result.allCaughtUp).toBe(false);
  });

  it('force=true includes learned cards that are not due', () => {
    const notDue = cardWith({ front: 'N1', status: 'learned', nextReviewAt: future });
    const fresh = cardWith({ front: 'N2', status: 'new' });
    const study = someStudy([notDue, fresh]);

    const { cards } = selectStudySession(study, { now, force: true, shuffle: noShuffle });
    expect(cards.map((c) => c.front)).toEqual(['N2', 'N1']);
  });

  it('applies the limit after ordering', () => {
    const cards = Array.from({ length: 5 }, (_, i) => cardWith({ front: `c${i}`, status: 'new' }));
    const { cards: selected } = selectStudySession(someStudy(cards), {
      now,
      limit: 3,
      shuffle: noShuffle,
    });
    expect(selected).toHaveLength(3);
    expect(selected.map((c) => c.front)).toEqual(['c0', 'c1', 'c2']);
  });

  it('treats cards without nextReviewAt as due', () => {
    const noDate = cardWith({ status: 'learned', nextReviewAt: null });
    const { cards } = selectStudySession(someStudy([noDate]), { now, shuffle: noShuffle });
    expect(cards).toHaveLength(1);
  });
});

describe('selectStudySession buckets and boundaries', () => {
  const now = '2026-03-10T12:00:00.000Z';

  it('puts new cards before due learned cards whatever their order in the deck', () => {
    const due = cardWith({ front: 'D', status: 'learned', nextReviewAt: null });
    const fresh = cardWith({ front: 'N', status: 'new' });
    const { cards } = selectStudySession(someStudy([due, fresh]), { now, shuffle: noShuffle });
    expect(cards.map((c) => c.front)).toEqual(['N', 'D']);
  });

  it('treats a card due exactly now as due', () => {
    const exact = cardWith({ status: 'learned', nextReviewAt: now });
    const { cards } = selectStudySession(someStudy([exact]), { now, shuffle: noShuffle });
    expect(cards).toEqual([exact]);
  });

  it('is not caught up when something is still due, even if other cards are not', () => {
    const study = someStudy([
      cardWith({ status: 'learned', nextReviewAt: '2099-01-01T00:00:00.000Z' }),
      cardWith({ status: 'new' }),
    ]);
    expect(selectStudySession(study, { now, shuffle: noShuffle }).allCaughtUp).toBe(false);
  });

  it('is never caught up when forced', () => {
    const study = someStudy([
      cardWith({ status: 'learned', nextReviewAt: '2099-01-01T00:00:00.000Z' }),
    ]);
    expect(selectStudySession(study, { now, force: true, shuffle: noShuffle }).allCaughtUp).toBe(
      false,
    );
  });

  it('returns everything when no limit is given and nothing for a limit of 0', () => {
    const study = someStudy([cardWith({ status: 'new' }), cardWith({ status: 'new' })]);
    expect(selectStudySession(study, { now, shuffle: noShuffle }).cards).toHaveLength(2);
    expect(selectStudySession(study, { now, limit: 0, shuffle: noShuffle }).cards).toHaveLength(0);
  });
});

describe('selectStudySession default shuffle', () => {
  const now = '2026-03-10T12:00:00.000Z';
  const four = () => ['a', 'b', 'c', 'd'].map((front) => cardWith({ front, status: 'new' }));

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [0, ['b', 'c', 'd', 'a']],
    [0.999, ['a', 'b', 'c', 'd']],
  ])('with Math.random() = %s runs Fisher-Yates over the bucket', (random, expected) => {
    vi.spyOn(Math, 'random').mockReturnValue(random);
    const { cards } = selectStudySession(someStudy(four()), { now });
    expect(cards.map((c) => c.front)).toEqual(expected);
  });

  it('does not mutate the deck it was given', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const study = someStudy(four());
    selectStudySession(study, { now });
    expect(study.cards.map((c) => c.front)).toEqual(['a', 'b', 'c', 'd']);
  });
});
