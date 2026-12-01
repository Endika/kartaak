import { DeleteCardUseCase } from '@application/use-cases/DeleteCardUseCase';
import { describe, expect, it } from 'vitest';
import { aCard, aStudy, seededRepo } from '../../helpers/studyFixtures';

describe('DeleteCardUseCase', () => {
  it('removes only the requested card and persists the result', async () => {
    const keep = aCard({ front: 'keep' });
    const drop = aCard({ front: 'drop' });
    const study = aStudy([drop, keep], { lastUpdatedAt: '2000-01-01T00:00:00.000Z' });
    const repo = await seededRepo(study);

    const next = await new DeleteCardUseCase(repo).execute(study.id, drop.id);

    expect(next.cards.map((c) => c.front)).toEqual(['keep']);
    expect(next.lastUpdatedAt).not.toBe(study.lastUpdatedAt);
    expect(await repo.findById(study.id)).toEqual(next);
  });

  it('leaves the cards alone when the id matches none', async () => {
    const study = aStudy([aCard(), aCard()]);
    const repo = await seededRepo(study);
    const next = await new DeleteCardUseCase(repo).execute(study.id, 'ghost');
    expect(next.cards).toHaveLength(2);
  });
});
