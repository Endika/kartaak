import { type Card, createCard } from '@domain/study/entities/Card';
import { createStudy, type Study } from '@domain/study/entities/Study';
import { createWorkflow, type StudyWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import { InMemoryStudyRepository } from '@infrastructure/persistence/InMemoryStudyRepository';

export function aWorkflow(overrides: Partial<StudyWorkflow> = {}): StudyWorkflow {
  return createWorkflow({
    theme: 'Geography',
    topics: [],
    instructions: '',
    quantity: 10,
    includeImages: false,
    aiModel: 'gemini',
    ...overrides,
  });
}

export function aCard(overrides: Partial<Card> = {}): Card {
  return { ...createCard({ front: 'front', back: 'back' }), ...overrides };
}

export function aStudy(cards: Card[] = [], overrides: Partial<Study> = {}): Study {
  return { ...createStudy(aWorkflow(), cards), ...overrides };
}

export async function seededRepo(study: Study): Promise<InMemoryStudyRepository> {
  const repo = new InMemoryStudyRepository();
  await repo.save(study);
  return repo;
}
