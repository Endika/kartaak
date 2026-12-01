import { MarkCardIssueUseCase } from '@application/use-cases/MarkCardIssueUseCase';
import type { CardIssueType } from '@domain/study/entities/CardIssue';
import { ValidationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

async function setup() {
  const card = aCard();
  const study = aStudy([card]);
  return { card, study, repo: await seededRepo(study) };
}

describe('MarkCardIssueUseCase', () => {
  it.each<[CardIssueType, string]>([
    ['typo', ''],
    ['confusing', '   '],
    ['other', 'Explained here'],
  ])('accepts a %s issue with description %j', async (type, description) => {
    const { card, study, repo } = await setup();
    const { issue } = await new MarkCardIssueUseCase(repo).execute(
      study.id,
      card.id,
      type,
      description,
    );
    expect(issue.type).toBe(type);
  });

  it.each(['', '   '])('rejects an "other" issue with description %j', async (description) => {
    const { card, study, repo } = await setup();
    await expect(
      new MarkCardIssueUseCase(repo).execute(study.id, card.id, 'other', description),
    ).rejects.toThrow(ValidationError);
    expect(await repo.findById(study.id)).toEqual(study);
  });
});
