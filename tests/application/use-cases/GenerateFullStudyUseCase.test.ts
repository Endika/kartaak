import { GenerateFullStudyUseCase } from '@application/use-cases/GenerateFullStudyUseCase';
import { InMemoryStudyRepository } from '@infrastructure/persistence/InMemoryStudyRepository';
import { AIGenerationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aWorkflow } from '../../helpers/studyFixtures';
import { FakeCardGenerator } from './fakes';

describe('GenerateFullStudyUseCase', () => {
  it('fails with a "no cards" error and stores nothing when the generator returns nothing', async () => {
    const repo = new InMemoryStudyRepository();
    const generator = new FakeCardGenerator([[]]);

    const run = new GenerateFullStudyUseCase(generator, repo).execute(aWorkflow());

    await expect(run).rejects.toThrow(AIGenerationError);
    await expect(run).rejects.toThrow(/no cards/i);
    expect(await repo.findAll()).toEqual([]);
  });
});
