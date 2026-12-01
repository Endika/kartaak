import { ReviewCardUseCase } from '@application/use-cases/ReviewCardUseCase';
import type { CardStatus, ReviewResult } from '@domain/study/entities/Card';
import { todayKey } from '@shared/utils/clock';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('ReviewCardUseCase', () => {
  it.each<[CardStatus, ReviewResult, CardStatus, number]>([
    ['new', 'correct', 'learning', 0],
    ['learning', 'correct', 'learned', 1],
    ['learning', 'partial', 'learning', 0],
    ['learned', 'correct', 'learned', 0],
    ['learned', 'incorrect', 'learning', 0],
  ])(
    '%s + %s gives %s and records %i learned transitions today',
    async (from, result, to, learned) => {
      const card = aCard({ status: from });
      const other = aCard({ front: 'untouched' });
      const study = aStudy([other, card]);
      const repo = await seededRepo(study);

      const next = await new ReviewCardUseCase(repo).execute(study.id, card.id, result);

      expect(next.cards[1]?.status).toBe(to);
      expect(next.cards[0]).toEqual(other);
      expect(next.dailyHistory).toEqual([
        { date: todayKey(), reviewed: 1, learnedTransitions: learned },
      ]);
      expect(await repo.findById(study.id)).toEqual(next);
    },
  );
});
