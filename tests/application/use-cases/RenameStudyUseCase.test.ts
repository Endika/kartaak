import { RenameStudyUseCase } from '@application/use-cases/RenameStudyUseCase';
import { ValidationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('RenameStudyUseCase', () => {
  it.each([
    ['  My new name  ', 'My new name'],
    [' x ', 'x'],
  ])('renames %j to %j and persists', async (input, expected) => {
    const study = aStudy();
    const repo = await seededRepo(study);

    const renamed = await new RenameStudyUseCase(repo).execute(study.id, input);

    expect(renamed.name).toBe(expected);
    expect((await repo.findById(study.id))?.name).toBe(expected);
  });

  it('rejects blank names without saving', async () => {
    const study = aStudy();
    const repo = await seededRepo(study);
    await expect(new RenameStudyUseCase(repo).execute(study.id, '   ')).rejects.toThrow(
      ValidationError,
    );
    expect(await repo.findById(study.id)).toEqual(study);
  });
});
