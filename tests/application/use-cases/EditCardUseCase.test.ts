import { EditCardUseCase } from '@application/use-cases/EditCardUseCase';
import { ValidationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('EditCardUseCase', () => {
  it('updates content, marks the card as edited and persists it', async () => {
    const card = aCard();
    const other = aCard({ front: 'other' });
    const study = aStudy([card, other]);
    const repo = await seededRepo(study);

    const updated = await new EditCardUseCase(repo).execute(study.id, card.id, ' New front ', 'B');

    expect(updated.cards[0]).toMatchObject({ front: 'New front', back: 'B', isEdited: true });
    expect(updated.cards[1]).toEqual(other);
    expect(await repo.findById(study.id)).toEqual(updated);
  });

  it.each([
    ['blank front', '   ', 'back'],
    ['blank back', 'front', '   '],
    ['empty front', '', 'back'],
    ['empty back', 'front', ''],
  ])('rejects %s without saving', async (_label, front, back) => {
    const card = aCard();
    const study = aStudy([card]);
    const repo = await seededRepo(study);

    await expect(new EditCardUseCase(repo).execute(study.id, card.id, front, back)).rejects.toThrow(
      new ValidationError('Front and back are required'),
    );
    expect(await repo.findById(study.id)).toEqual(study);
  });
});
