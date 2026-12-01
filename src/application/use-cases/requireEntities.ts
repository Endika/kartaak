import type { Card } from '@domain/study/entities/Card';
import type { CardIssue } from '@domain/study/entities/CardIssue';
import type { Study } from '@domain/study/entities/Study';
import type { IStudyRepository } from '@domain/study/repositories/IStudyRepository';
import { AppError } from '@shared/errors/AppError';

export async function requireStudy(studies: IStudyRepository, studyId: string): Promise<Study> {
  const study = await studies.findById(studyId);
  if (!study) throw new AppError(`Study ${studyId} not found`);
  return study;
}

export function requireCard(study: Study, cardId: string): Card {
  const card = study.cards.find((c) => c.id === cardId);
  if (!card) throw new AppError(`Card ${cardId} not found in study ${study.id}`);
  return card;
}

export function requireIssue(card: Card, issueId: string): CardIssue {
  // Stryker disable next-line ArrayDeclaration: a placeholder entry has no id, so it never matches
  const issue = (card.issues ?? []).find((i) => i.id === issueId);
  if (!issue) throw new AppError(`Issue ${issueId} not found`);
  return issue;
}
