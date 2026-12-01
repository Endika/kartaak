import { UpdateIssueStatusUseCase } from '@application/use-cases/UpdateIssueStatusUseCase';
import { attachIssue } from '@domain/study/entities/Card';
import { createIssue } from '@domain/study/entities/CardIssue';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('UpdateIssueStatusUseCase', () => {
  it.each([
    ['resolve', 'resolved'],
    ['dismiss', 'dismissed'],
  ] as const)(
    '%s moves only that issue to %s and leaves the card content',
    async (action, status) => {
      const target = createIssue({ type: 'typo', description: 'a' });
      const bystander = createIssue({ type: 'confusing', description: 'b' });
      const card = attachIssue(attachIssue(aCard(), bystander), target);
      const study = aStudy([card]);
      const repo = await seededRepo(study);

      const next = await new UpdateIssueStatusUseCase(repo).execute(
        study.id,
        card.id,
        target.id,
        action,
      );

      const issues = next.cards[0]?.issues;
      expect(issues?.find((i) => i.id === target.id)?.status).toBe(status);
      expect(issues?.find((i) => i.id === bystander.id)?.status).toBe('pending');
      expect(next.cards[0]).toMatchObject({ front: card.front, back: card.back, isEdited: false });
      expect(await repo.findById(study.id)).toEqual(next);
    },
  );
});
