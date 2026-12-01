import type {
  ExistingCardHint,
  GeneratedCard,
  ICardGeneratorService,
} from '@domain/ai-generation/services/ICardGeneratorService';
import type { StudyWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { InvalidAIResponseError, MissingApiKeyError } from '@shared/errors/AppError';
import { callOpenAI } from '../providerCalls';
import { collectCards, parseJson } from './cardParsing';
import { buildCardPrompt } from './prompts/cardPrompt';

// Stryker disable StringLiteral: prompt text
const SYSTEM_PROMPT =
  'You return a JSON object with a single "cards" array. Each item is { "front": string, "back": string, "imageUrl"?: string }. No extra commentary.';
// Stryker restore StringLiteral

export class OpenAICardGeneratorClient implements ICardGeneratorService {
  constructor(private readonly apiKeys: IApiKeyStorage) {}

  async generate(
    workflow: StudyWorkflow,
    count: number,
    existing: readonly ExistingCardHint[] = [],
  ): Promise<GeneratedCard[]> {
    const apiKey = this.apiKeys.get('openai');
    if (!apiKey) throw new MissingApiKeyError('openai');
    const text = await callOpenAI({
      apiKey,
      prompt: buildCardPrompt(workflow, count, existing),
      system: SYSTEM_PROMPT,
      temperature: 0.7,
    });
    return extractCards(text);
  }
}

function extractCards(text: string): GeneratedCard[] {
  const parsed = parseJson('openai', text);
  const list =
    Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : Array.isArray((parsed as Record<string, unknown> | null)?.cards)
        ? ((parsed as Record<string, unknown>).cards as unknown[])
        : null;
  if (!list) {
    throw new InvalidAIResponseError('openai', 'response did not contain a cards array');
  }
  return collectCards('openai', list);
}
