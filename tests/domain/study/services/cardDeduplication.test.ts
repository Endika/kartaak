import { createCard } from '@domain/study/entities/Card';
import { cardFingerprint, dedupeCards } from '@domain/study/services/cardDeduplication';
import { describe, expect, it } from 'vitest';

describe('dedupeCards', () => {
  it('removes exact duplicates within the candidate batch', () => {
    const a = createCard({ front: '7 x 1', back: '7' });
    const b = createCard({ front: '7 x 1', back: '7' });
    const c = createCard({ front: '7 x 2', back: '14' });
    const { unique, duplicatesRemoved } = dedupeCards([a, b, c]);
    expect(unique).toHaveLength(2);
    expect(duplicatesRemoved).toBe(1);
  });
});

describe('cardFingerprint', () => {
  it.each([
    ['punctuation', '¿Qué? ¡Sí!', 'que si'],
    ['inner whitespace runs', 'a \t\n b', 'a b'],
    ['outer whitespace', '  a  ', 'a'],
  ])('normalises %s', (_label, input, expected) => {
    expect(cardFingerprint({ front: input, back: input })).toBe(`${expected}::${expected}`);
  });
});
