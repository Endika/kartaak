import type { GeneratedCard } from '@domain/ai-generation/services/ICardGeneratorService';
import { type AIProvider, InvalidAIResponseError } from '@shared/errors/AppError';

export function parseJson(provider: AIProvider, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new InvalidAIResponseError(provider, 'response was not valid JSON', cause);
  }
}

export function parseCardsFromArrayText(provider: AIProvider, raw: string): GeneratedCard[] {
  const parsed = parseJson(provider, extractJsonArray(raw));
  if (!Array.isArray(parsed)) {
    throw new InvalidAIResponseError(provider, 'response was not a JSON array');
  }
  return collectCards(provider, parsed);
}

export function collectCards(provider: AIProvider, list: readonly unknown[]): GeneratedCard[] {
  const cards: GeneratedCard[] = [];
  for (const item of list) {
    // Stryker disable next-line ConditionalExpression: primitives have no front/back, so the type check is redundant with the empty-side skip
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const front = String(obj.front ?? '').trim();
    const back = String(obj.back ?? '').trim();
    if (!front || !back) continue;
    const card: GeneratedCard = { front, back };
    if (typeof obj.imageUrl === 'string' && obj.imageUrl.trim().length > 0) {
      card.imageUrl = obj.imageUrl.trim();
    }
    cards.push(card);
  }
  if (cards.length === 0) {
    throw new InvalidAIResponseError(provider, 'no usable cards in array');
  }
  return cards;
}

function extractJsonArray(text: string): string {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  // Stryker disable next-line EqualityOperator: start and end are different characters, so end === start cannot happen
  if (start === -1 || end <= start) {
    return text;
  }
  return text.slice(start, end + 1);
}
