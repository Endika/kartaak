import { updateIssueInCard } from '@domain/study/entities/Card';
import { dismissIssue, resolveIssue } from '@domain/study/entities/CardIssue';
import { replaceCard, type Study } from '@domain/study/entities/Study';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { requireCard, requireIssue, requireStudy } from './requireEntities';

export type IssueAction = 'resolve' | 'dismiss';

export class UpdateIssueStatusUseCase {
  constructor(private readonly studies: IStudyRepository) {}

  async execute(
    studyId: string,
    cardId: string,
    issueId: string,
    action: IssueAction,
  ): Promise<Study> {
    const study = await requireStudy(this.studies, studyId);
    const card = requireCard(study, cardId);
    const issue = requireIssue(card, issueId);
    const updatedIssue = action === 'resolve' ? resolveIssue(issue) : dismissIssue(issue);
    const updatedCard = updateIssueInCard(card, updatedIssue);
    const next = replaceCard(study, updatedCard);
    await this.studies.save(next);
    return next;
  }
}
