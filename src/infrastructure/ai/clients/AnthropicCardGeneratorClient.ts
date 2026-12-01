import type {
  ExistingCardHint,
  GeneratedCard,
  ICardGeneratorService,
} from '@domain/ai-generation/services/ICardGeneratorService';
import type { StudyWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { MissingApiKeyError } from '@shared/errors/AppError';
import { callAnthropic } from '../providerCalls';
import { parseCardsFromArrayText } from './cardParsing';
import { buildCardPrompt } from './prompts/cardPrompt';

// Stryker disable StringLiteral: prompt text
const SYSTEM_PROMPT =
  'You generate flashcards. Reply with a JSON array only — each element { "front": string, "back": string, "imageUrl"?: string }. No commentary, no markdown fences.';
// Stryker restore StringLiteral

export class AnthropicCardGeneratorClient implements ICardGeneratorService {
  constructor(private readonly apiKeys: IApiKeyStorage) {}

  async generate(
    workflow: StudyWorkflow,
    count: number,
    existing: readonly ExistingCardHint[] = [],
  ): Promise<GeneratedCard[]> {
    const apiKey = this.apiKeys.get('anthropic');
    if (!apiKey) throw new MissingApiKeyError('anthropic');
    const text = await callAnthropic({
      apiKey,
      prompt: buildCardPrompt(workflow, count, existing),
      system: SYSTEM_PROMPT,
      temperature: 0.7,
      maxTokens: 4096,
    });
    return parseCardsFromArrayText('anthropic', text);
  }
}
