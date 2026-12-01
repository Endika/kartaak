import type {
  ExistingCardHint,
  GeneratedCard,
  ICardGeneratorService,
} from '@domain/ai-generation/services/ICardGeneratorService';
import type { StudyWorkflow } from '@domain/study/value-objects/StudyWorkflow';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { MissingApiKeyError } from '@shared/errors/AppError';
import { callGemini } from '../providerCalls';
import { parseCardsFromArrayText } from './cardParsing';
import { buildCardPrompt } from './prompts/cardPrompt';

export class GeminiCardGeneratorClient implements ICardGeneratorService {
  constructor(private readonly apiKeys: IApiKeyStorage) {}

  async generate(
    workflow: StudyWorkflow,
    count: number,
    existing: readonly ExistingCardHint[] = [],
  ): Promise<GeneratedCard[]> {
    const apiKey = this.apiKeys.get('gemini');
    if (!apiKey) throw new MissingApiKeyError('gemini');
    const text = await callGemini({
      apiKey,
      prompt: buildCardPrompt(workflow, count, existing),
      temperature: 0.7,
    });
    return parseCardsFromArrayText('gemini', text);
  }
}
