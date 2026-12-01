import { attachIssue } from '@domain/study/entities/Card';
import { type CardIssue, type CardIssueType, createIssue } from '@domain/study/entities/CardIssue';
import { replaceCard, type Study } from '@domain/study/entities/Study';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { ValidationError } from '@shared/errors/AppError';
import { requireCard, requireStudy } from './requireEntities';

export class MarkCardIssueUseCase {
  constructor(private readonly studies: IStudyRepository) {}

  async execute(
    studyId: string,
    cardId: string,
    type: CardIssueType,
    description: string,
  ): Promise<{ study: Study; issue: CardIssue }> {
    if (!description.trim() && type === 'other') {
      throw new ValidationError('Describe the issue when picking "other"');
    }
    const study = await requireStudy(this.studies, studyId);
    const card = requireCard(study, cardId);
    const issue = createIssue({ type, description });
    const updatedCard = attachIssue(card, issue);
    const next = replaceCard(study, updatedCard);
    await this.studies.save(next);
    return { study: next, issue };
  }
}
