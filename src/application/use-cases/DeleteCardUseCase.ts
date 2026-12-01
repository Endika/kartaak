import type { Study } from '@domain/study/entities/Study';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { nowIso } from '@shared/utils/clock';
import { requireStudy } from './requireEntities';

export class DeleteCardUseCase {
  constructor(private readonly studies: IStudyRepository) {}

  async execute(studyId: string, cardId: string): Promise<Study> {
    const study = await requireStudy(this.studies, studyId);
    const next: Study = {
      ...study,
      cards: study.cards.filter((c) => c.id !== cardId),
      lastUpdatedAt: nowIso(),
    };
    await this.studies.save(next);
    return next;
  }
}
