import { ApplyIssueResolutionUseCase } from '@application/use-cases/ApplyIssueResolutionUseCase';
import { attachIssue } from '@domain/study/entities/Card';
import { createIssue } from '@domain/study/entities/CardIssue';
import { ValidationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

async function setup() {
  const issue = createIssue({ type: 'typo', description: 'fix' });
  const card = attachIssue(aCard({ front: 'Foo', back: 'Bar' }), issue);
  const study = aStudy([card]);
  return { issue, card, study, repo: await seededRepo(study) };
}

describe('ApplyIssueResolutionUseCase', () => {
  it('rewrites the card, resolves the issue and persists both', async () => {
    const { issue, card, study, repo } = await setup();

    const next = await new ApplyIssueResolutionUseCase(repo).execute(
      study.id,
      card.id,
      issue.id,
      ' Better front ',
      'Better back',
    );

    expect(next.cards[0]).toMatchObject({
      front: 'Better front',
      back: 'Better back',
      isEdited: true,
    });
    expect(next.cards[0]?.issues?.[0]?.status).toBe('resolved');
    expect(await repo.findById(study.id)).toEqual(next);
  });

  it.each([
    ['empty front', '', 'back'],
    ['blank front', '   ', 'back'],
    ['empty back', 'front', ''],
    ['blank back', 'front', '   '],
  ])('rejects %s without saving', async (_label, front, back) => {
    const { issue, card, study, repo } = await setup();
    await expect(
      new ApplyIssueResolutionUseCase(repo).execute(study.id, card.id, issue.id, front, back),
    ).rejects.toThrow(new ValidationError('Resolution must include both front and back'));
    expect(await repo.findById(study.id)).toEqual(study);
  });
});
