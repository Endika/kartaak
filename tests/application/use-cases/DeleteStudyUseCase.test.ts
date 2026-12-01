import { DeleteStudyUseCase } from '@application/use-cases/DeleteStudyUseCase';
import { describe, expect, it } from 'vitest';
import { aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('DeleteStudyUseCase', () => {
  it('deletes the given study and keeps the others', async () => {
    const doomed = aStudy();
    const survivor = aStudy();
    const repo = await seededRepo(doomed);
    await repo.save(survivor);

    await new DeleteStudyUseCase(repo).execute(doomed.id);

    expect(await repo.findById(doomed.id)).toBeNull();
    expect(await repo.findById(survivor.id)).not.toBeNull();
  });
});
