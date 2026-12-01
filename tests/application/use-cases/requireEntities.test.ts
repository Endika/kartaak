import { requireCard, requireIssue, requireStudy } from '@application/use-cases/requireEntities';
import { attachIssue } from '@domain/study/entities/Card';
import { createIssue } from '@domain/study/entities/CardIssue';
import { AppError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('requireStudy', () => {
  it('returns the stored study', async () => {
    const study = aStudy();
    const repo = await seededRepo(study);
    expect(await requireStudy(repo, study.id)).toEqual(study);
  });

  it('throws an AppError naming the missing study', async () => {
    const repo = await seededRepo(aStudy());
    const error = await requireStudy(repo, 'ghost').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).message).toBe('Study ghost not found');
  });
});

describe('requireCard', () => {
  it('finds the card by id among several', () => {
    const first = aCard({ front: 'one' });
    const second = aCard({ front: 'two' });
    expect(requireCard(aStudy([first, second]), second.id)).toBe(second);
  });

  it('throws an AppError naming the card and the study', () => {
    const study = aStudy([aCard()], { id: 's1' });
    expect(() => requireCard(study, 'ghost')).toThrow(AppError);
    expect(() => requireCard(study, 'ghost')).toThrow('Card ghost not found in study s1');
  });
});

describe('requireIssue', () => {
  it('finds the issue by id among several', () => {
    const a = createIssue({ type: 'typo', description: 'a' });
    const b = createIssue({ type: 'typo', description: 'b' });
    const card = attachIssue(attachIssue(aCard(), a), b);
    expect(requireIssue(card, b.id)).toBe(b);
  });

  it('throws an AppError when the card has no issues at all', () => {
    const card = aCard();
    delete card.issues;
    expect(() => requireIssue(card, 'ghost')).toThrow(AppError);
    expect(() => requireIssue(card, 'ghost')).toThrow('Issue ghost not found');
  });
});
