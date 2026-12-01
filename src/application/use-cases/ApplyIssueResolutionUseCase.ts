import { editCardContent, updateIssueInCard } from '@domain/study/entities/Card';
import { resolveIssue } from '@domain/study/entities/CardIssue';
import { replaceCard, type Study } from '@domain/study/entities/Study';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { ValidationError } from '@shared/errors/AppError';
import { requireCard, requireIssue, requireStudy } from './requireEntities';

export class ApplyIssueResolutionUseCase {
  constructor(private readonly studies: IStudyRepository) {}

  async execute(
    studyId: string,
    cardId: string,
    issueId: string,
    proposedFront: string,
    proposedBack: string,
  ): Promise<Study> {
    if (!proposedFront.trim() || !proposedBack.trim()) {
      throw new ValidationError('Resolution must include both front and back');
    }
    const study = await requireStudy(this.studies, studyId);
    const card = requireCard(study, cardId);
    const issue = requireIssue(card, issueId);

    const edited = editCardContent(card, proposedFront, proposedBack);
    const resolved = updateIssueInCard(edited, resolveIssue(issue));
    const next = replaceCard(study, resolved);
    await this.studies.save(next);
    return next;
  }
}
