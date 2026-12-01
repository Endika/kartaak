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
  it('attaches a pending issue to the card and persists it', async () => {
    const { card, study, repo } = await setup();

    const result = await new MarkCardIssueUseCase(repo).execute(
      study.id,
      card.id,
      'typo',
      ' Typo on the back ',
    );

    expect(result.issue).toMatchObject({
      type: 'typo',
      description: 'Typo on the back',
      status: 'pending',
    });
    expect(result.study.cards[0]?.issues).toEqual([result.issue]);
    expect(await repo.findById(study.id)).toEqual(result.study);
  });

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
