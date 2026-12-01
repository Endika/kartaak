import { editCardContent } from '@domain/study/entities/Card';
import { replaceCard, type Study } from '@domain/study/entities/Study';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { ValidationError } from '@shared/errors/AppError';
import { requireCard, requireStudy } from './requireEntities';

export class EditCardUseCase {
  constructor(private readonly studies: IStudyRepository) {}

  async execute(studyId: string, cardId: string, front: string, back: string): Promise<Study> {
    if (!front.trim() || !back.trim()) {
      throw new ValidationError('Front and back are required');
    }
    const study = await requireStudy(this.studies, studyId);
    const card = requireCard(study, cardId);
    const updated = editCardContent(card, front, back);
    const next = replaceCard(study, updated);
    await this.studies.save(next);
    return next;
  }
}
