import { applyReview, createCard } from '@domain/study/entities/Card';
import { createStudy, recordDailyActivity, type Study } from '@domain/study/entities/Study';
import { computeStats } from '@domain/study/services/studyStats';
import { createWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { dayKeyAt } from '@shared/utils/clock';
import { describe, expect, it } from 'vitest';

function emptyStudy(): Study {
  const workflow = createWorkflow({
    theme: 'Test',
    topics: [],
    instructions: '',
    quantity: 10,
    includeImages: false,
    aiModel: 'gemini',
  });
  return createStudy(workflow, []);
}

describe('computeStats — distribution', () => {
  it('counts each status separately and rounds learnedPct', () => {
    const newCard = createCard({ front: 'a', back: 'b' });
    const learningCard = applyReview(createCard({ front: 'c', back: 'd' }), 'partial');
    const learnedCard = applyReview(
      applyReview(createCard({ front: 'e', back: 'f' }), 'correct'),
      'correct',
    );
    const study: Study = { ...emptyStudy(), cards: [newCard, learningCard, learnedCard] };
    const stats = computeStats(study);
    expect(stats.total).toBe(3);
    expect(stats.newCount).toBe(1);
    expect(stats.learning).toBe(1);
    expect(stats.learned).toBe(1);
    expect(stats.learnedPct).toBe(33);
  });

  it('returns zeros and a single empty trend for an empty study', () => {
    const stats = computeStats(emptyStudy());
    expect(stats.total).toBe(0);
    expect(stats.learnedPct).toBe(0);
    expect(stats.daily).toHaveLength(30);
    expect(stats.daily.every((d) => d.reviewed === 0)).toBe(true);
  });
});

describe('computeStats — streak', () => {
  it('is zero when there has been no activity today or yesterday', () => {
    const stats = computeStats(emptyStudy());
    expect(stats.streakDays).toBe(0);
  });

  it('counts consecutive days ending today', () => {
    let study = emptyStudy();
    for (let i = 0; i < 5; i++) {
      study = recordDailyActivity(study, dayKeyAt(-i), {
        reviewed: 3,
        learnedTransitions: 0,
      });
    }
    expect(computeStats(study).streakDays).toBe(5);
  });

  it('still counts the streak ending yesterday when today has no activity', () => {
    let study = emptyStudy();
    for (let i = 1; i <= 3; i++) {
      study = recordDailyActivity(study, dayKeyAt(-i), {
        reviewed: 1,
        learnedTransitions: 0,
      });
    }
    expect(computeStats(study).streakDays).toBe(3);
  });

  it.each([
    ['a missing day', null],
    ['a recorded day with nothing reviewed', 0],
  ])('breaks on %s', (_, reviewedTwoDaysAgo) => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(0), { reviewed: 1, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-1), { reviewed: 1, learnedTransitions: 0 });
    if (reviewedTwoDaysAgo !== null) {
      study = recordDailyActivity(study, dayKeyAt(-2), {
        reviewed: reviewedTwoDaysAgo,
        learnedTransitions: 1,
      });
    }
    study = recordDailyActivity(study, dayKeyAt(-3), { reviewed: 1, learnedTransitions: 0 });
    expect(computeStats(study).streakDays).toBe(2);
  });
});

describe('computeStats — aggregates', () => {
  it('reviewedLast30Days sums activity within the 30-day window', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(-5), { reviewed: 4, learnedTransitions: 1 });
    study = recordDailyActivity(study, dayKeyAt(-10), { reviewed: 6, learnedTransitions: 2 });
    // outside window
    study = recordDailyActivity(study, dayKeyAt(-60), { reviewed: 99, learnedTransitions: 9 });
    const stats = computeStats(study);
    expect(stats.reviewedLast30Days).toBe(10);
  });

  it('bestDay is the entry with the highest reviewed count across all-time history', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(-2), { reviewed: 3, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-50), { reviewed: 12, learnedTransitions: 4 });
    study = recordDailyActivity(study, dayKeyAt(-7), { reviewed: 8, learnedTransitions: 1 });
    const stats = computeStats(study);
    expect(stats.bestDay).toEqual({ date: dayKeyAt(-50), reviewed: 12 });
  });

  it('avgPerActiveDay only divides by days with reviewed > 0', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(-1), { reviewed: 4, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-2), { reviewed: 6, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-3), { reviewed: 0, learnedTransitions: 0 });
    const stats = computeStats(study);
    expect(stats.daysStudiedTotal).toBe(2);
    expect(stats.avgPerActiveDay).toBe(5);
  });
});

describe('computeStats — details', () => {
  it('empty history gives zero average, no best day and no days studied', () => {
    const stats = computeStats(emptyStudy());
    expect(stats.avgPerActiveDay).toBe(0);
    expect(stats.bestDay).toBeNull();
    expect(stats.daysStudiedTotal).toBe(0);
    expect(stats.reviewedLast30Days).toBe(0);
  });

  it('daily lists the window oldest first with each day learnedTransitions', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(-1), { reviewed: 2, learnedTransitions: 1 });
    const { daily } = computeStats(study, 3);
    expect(daily).toEqual([
      { date: dayKeyAt(-2), reviewed: 0, learnedTransitions: 0 },
      { date: dayKeyAt(-1), reviewed: 2, learnedTransitions: 1 },
      { date: dayKeyAt(0), reviewed: 0, learnedTransitions: 0 },
    ]);
  });

  it('rounds the average to one decimal', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(-1), { reviewed: 4, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-2), { reviewed: 3, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-3), { reviewed: 3, learnedTransitions: 0 });
    expect(computeStats(study).avgPerActiveDay).toBe(3.3);
  });

  it('keeps the earliest recorded day when several days tie for best', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(-9), { reviewed: 5, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-3), { reviewed: 5, learnedTransitions: 0 });
    expect(computeStats(study).bestDay).toEqual({ date: dayKeyAt(-9), reviewed: 5 });
  });

  it('a recorded but empty today does not hide the streak ending yesterday', () => {
    let study = emptyStudy();
    study = recordDailyActivity(study, dayKeyAt(0), { reviewed: 0, learnedTransitions: 0 });
    study = recordDailyActivity(study, dayKeyAt(-1), { reviewed: 2, learnedTransitions: 0 });
    expect(computeStats(study).streakDays).toBe(1);
  });

  it('caps the streak at 365 days', () => {
    let study = emptyStudy();
    for (let i = 0; i < 400; i++) {
      study = recordDailyActivity(study, dayKeyAt(-i), { reviewed: 1, learnedTransitions: 0 });
    }
    expect(computeStats(study).streakDays).toBe(365);
  });
});
