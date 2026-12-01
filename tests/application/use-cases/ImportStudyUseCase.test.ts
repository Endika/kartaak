import {
  STUDY_EXPORT_FORMAT_VERSION,
  type StudyExportEnvelope,
} from '@application/use-cases/ExportStudyUseCase';
import { ImportStudyUseCase } from '@application/use-cases/ImportStudyUseCase';
import { attachIssue } from '@domain/study/entities/Card';
import { createIssue } from '@domain/study/entities/CardIssue';
import { InMemoryStudyRepository } from '@infrastructure/persistence/InMemoryStudyRepository';
import { ValidationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, aWorkflow } from '../../helpers/studyFixtures';

function progressedStudy() {
  const issue = createIssue({ type: 'typo', description: 'x' });
  const worked = attachIssue(
    aCard({
      front: 'a',
      status: 'learned',
      reviewCount: 4,
      correctCount: 3,
      lastReviewedAt: '2026-01-01T00:00:00.000Z',
      nextReviewAt: '2026-01-08T00:00:00.000Z',
      isEdited: true,
    }),
    issue,
  );
  const noIssues = aCard({ front: 'b' });
  delete noIssues.issues;
  return aStudy([worked, noIssues], {
    workflow: aWorkflow({ theme: 'Geography', topics: ['Europe'], aiModel: 'openai' }),
  });
}

function envelopeOf(study = progressedStudy()): StudyExportEnvelope {
  return {
    format: 'kartaak.study',
    version: STUDY_EXPORT_FORMAT_VERSION,
    exportedAt: '2026-01-01T00:00:00.000Z',
    study,
  };
}

describe('ImportStudyUseCase fresh-copy', () => {
  it('resets progress, edits and issues and assigns new ids, keeping the workflow', async () => {
    const source = progressedStudy();
    const repo = new InMemoryStudyRepository();

    const imported = await new ImportStudyUseCase(repo).execute(envelopeOf(source), 'fresh-copy');

    expect(imported.id).not.toBe(source.id);
    expect(imported.workflow).toEqual(source.workflow);
    expect(imported.cards.map((c) => c.front)).toEqual(['a', 'b']);
    for (const [i, card] of imported.cards.entries()) {
      expect(card.id).not.toBe(source.cards[i]?.id);
      expect(card).toMatchObject({
        status: 'new',
        reviewCount: 0,
        correctCount: 0,
        lastReviewedAt: null,
        nextReviewAt: null,
        isEdited: false,
        issues: [],
      });
    }
    expect(await repo.findById(imported.id)).toEqual(imported);
  });

  it('raises the workflow quantity to the number of cards', async () => {
    const cards = Array.from({ length: 6 }, (_, i) => aCard({ front: `c${i}` }));
    const source = aStudy(cards, { workflow: aWorkflow({ quantity: 4 }) });
    const imported = await new ImportStudyUseCase(new InMemoryStudyRepository()).execute(
      envelopeOf(source),
      'fresh-copy',
    );
    expect(imported.workflow.quantity).toBe(6);
  });
});

describe('ImportStudyUseCase keep-progress', () => {
  it('keeps every card as exported, defaults missing issues to [] and assigns a new study id', async () => {
    const source = progressedStudy();
    const repo = new InMemoryStudyRepository();

    const imported = await new ImportStudyUseCase(repo).execute(
      envelopeOf(source),
      'keep-progress',
    );

    expect(imported.id).not.toBe(source.id);
    expect(imported.cards[0]).toEqual(source.cards[0]);
    expect(imported.cards[1]).toEqual({ ...source.cards[1], issues: [] });
    expect(await repo.findById(imported.id)).toEqual(imported);
  });
});

describe('ImportStudyUseCase rejects bad payloads', () => {
  const study = progressedStudy();

  it.each<[string, unknown, string]>([
    ['null', null, 'Import payload is not a JSON object'],
    ['a string', 'text', 'Import payload is not a JSON object'],
    [
      'a wrong format marker',
      { format: 'other', version: STUDY_EXPORT_FORMAT_VERSION, study },
      'File is not a Kartaak study export',
    ],
    [
      'a wrong version',
      { format: 'kartaak.study', version: 999, study },
      'Unsupported export version: 999',
    ],
    [
      'no study',
      { format: 'kartaak.study', version: STUDY_EXPORT_FORMAT_VERSION },
      'Export envelope is missing study/cards/workflow',
    ],
    [
      'no cards array',
      {
        format: 'kartaak.study',
        version: STUDY_EXPORT_FORMAT_VERSION,
        study: { ...study, cards: 'x' },
      },
      'Export envelope is missing study/cards/workflow',
    ],
    [
      'no workflow',
      {
        format: 'kartaak.study',
        version: STUDY_EXPORT_FORMAT_VERSION,
        study: { ...study, workflow: undefined },
      },
      'Export envelope is missing study/cards/workflow',
    ],
  ])('rejects %s and stores nothing', async (_label, payload, message) => {
    const repo = new InMemoryStudyRepository();
    const run = new ImportStudyUseCase(repo).execute(payload, 'fresh-copy');
    await expect(run).rejects.toThrow(ValidationError);
    await expect(run).rejects.toThrow(message);
    expect(await repo.findAll()).toEqual([]);
  });
});
