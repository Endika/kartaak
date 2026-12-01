import { ResolveIssueWithAIUseCase } from '@application/use-cases/ResolveIssueWithAIUseCase';
import type { IIssueResolverService } from '@domain/ai-generation/services/IIssueResolverService';
import { attachIssue } from '@domain/study/entities/Card';
import { createIssue } from '@domain/study/entities/CardIssue';
import { describe, expect, it, vi } from 'vitest';
import { aCard, aStudy, aWorkflow, seededRepo } from '../../helpers/studyFixtures';

describe('ResolveIssueWithAIUseCase', () => {
  it('asks the resolver configured on the study for the chosen card and issue', async () => {
    const issue = createIssue({ type: 'typo', description: 'fix' });
    const card = attachIssue(aCard(), issue);
    const study = aStudy([aCard(), card], { workflow: aWorkflow({ aiModel: 'anthropic' }) });
    const proposal = { proposedFront: 'F', proposedBack: 'B', rationale: 'R' };
    const resolve = vi.fn().mockResolvedValue(proposal);
    const resolver: IIssueResolverService = { resolve };

    const result = await new ResolveIssueWithAIUseCase(resolver, await seededRepo(study)).execute(
      study.id,
      card.id,
      issue.id,
    );

    expect(result).toBe(proposal);
    expect(resolve).toHaveBeenCalledWith('anthropic', card, issue);
  });
});
