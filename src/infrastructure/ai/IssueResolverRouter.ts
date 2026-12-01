import type {
  IIssueResolverService,
  IssueResolution,
} from '@domain/ai-generation/services/IIssueResolverService';
import type { Card } from '@domain/study/entities/Card';
import type { CardIssue } from '@domain/study/entities/CardIssue';
import type { AIModelId } from '@domain/study/value-objects/StudyWorkflow';
import type { IApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { InvalidAIResponseError, MissingApiKeyError } from '@shared/errors/AppError';
import { parseJson } from './clients/cardParsing';
import { buildIssueResolverPrompt } from './clients/prompts/issueResolverPrompt';
import { callAnthropic, callGemini, callOpenAI } from './providerCalls';

// Stryker disable StringLiteral: prompt text
const SYSTEM_PROMPT =
  'Respond strictly as the JSON object requested. No commentary, no markdown fences.';
// Stryker restore StringLiteral
const TEMPERATURE = 0.4;
const MAX_TOKENS = 1024;

export class IssueResolverRouter implements IIssueResolverService {
  constructor(private readonly apiKeys: IApiKeyStorage) {}

  async resolve(model: AIModelId, card: Card, issue: CardIssue): Promise<IssueResolution> {
    const prompt = buildIssueResolverPrompt(card, issue);
    const raw = await this.dispatch(model, prompt);
    return parseResolution(model, raw);
  }

  private async dispatch(model: AIModelId, prompt: string): Promise<string> {
    const apiKey = this.apiKeys.get(model);
    if (!apiKey) throw new MissingApiKeyError(model);
    const request = { apiKey, prompt, system: SYSTEM_PROMPT, temperature: TEMPERATURE };
    if (model === 'gemini') return callGemini(request);
    if (model === 'openai') return callOpenAI(request);
    return callAnthropic({ ...request, maxTokens: MAX_TOKENS });
  }
}

function parseResolution(model: AIModelId, raw: string): IssueResolution {
  const parsed = parseJson(model, extractJsonObject(raw));
  if (!parsed || typeof parsed !== 'object') {
    throw new InvalidAIResponseError(model, 'response was not a JSON object');
  }
  const obj = parsed as Record<string, unknown>;
  const front = String(obj.front ?? '').trim();
  const back = String(obj.back ?? '').trim();
  if (!front || !back) {
    throw new InvalidAIResponseError(model, 'response is missing front or back');
  }
  const rationale = typeof obj.rationale === 'string' ? obj.rationale.trim() : undefined;
  return rationale
    ? { proposedFront: front, proposedBack: back, rationale }
    : { proposedFront: front, proposedBack: back };
}

function extractJsonObject(text: string): string {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  // Stryker disable next-line EqualityOperator: start and end are different characters, so end === start cannot happen
  if (start === -1 || end <= start) return text;
  return text.slice(start, end + 1);
}
