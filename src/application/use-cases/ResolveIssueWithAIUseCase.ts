import type {
  IIssueResolverService,
  IssueResolution,
} from '@domain/ai-generation/services/IIssueResolverService';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { requireCard, requireIssue, requireStudy } from './requireEntities';

export class ResolveIssueWithAIUseCase {
  constructor(
    private readonly resolver: IIssueResolverService,
    private readonly studies: IStudyRepository,
  ) {}

  async execute(studyId: string, cardId: string, issueId: string): Promise<IssueResolution> {
    const study = await requireStudy(this.studies, studyId);
    const card = requireCard(study, cardId);
    const issue = requireIssue(card, issueId);

    return this.resolver.resolve(study.workflow.aiModel, card, issue);
  }
}
