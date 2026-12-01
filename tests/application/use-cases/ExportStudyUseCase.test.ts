import {
  ExportStudyUseCase,
  STUDY_EXPORT_FORMAT_VERSION,
} from '@application/use-cases/ExportStudyUseCase';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('ExportStudyUseCase', () => {
  it('wraps the stored study in a versioned envelope', async () => {
    const study = aStudy([aCard()]);
    const repo = await seededRepo(study);

    const envelope = await new ExportStudyUseCase(repo).execute(study.id);

    expect(envelope).toEqual({
      format: 'kartaak.study',
      version: STUDY_EXPORT_FORMAT_VERSION,
      exportedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/),
      study,
    });
  });
});
