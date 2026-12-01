import type { AIProvider } from '@shared/errors/AppError';
import { EmptyAIResponseError } from '@shared/errors/AppError';
import { mapFetchFailure, mapHttpError, mapOpenAIFetchFailure, safeJson } from './errors';

const GEMINI_MODEL = 'gemini-3.1-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const OPENAI_MODEL = 'gpt-6-luna';
const OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const ANTHROPIC_MODEL = 'claude-haiku-4-5';
const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

export interface TextRequest {
  apiKey: string;
  prompt: string;
  system: string;
  temperature: number;
}

export interface AnthropicTextRequest extends TextRequest {
  maxTokens: number;
}

async function postJson(
  provider: AIProvider,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  onFetchFailure: (cause: unknown) => Error | Promise<Error>,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  } catch (cause) {
    throw await onFetchFailure(cause);
  }
  if (!response.ok) throw mapHttpError(provider, response, await safeJson(response));
  return safeJson(response);
}

function requireText(provider: AIProvider, text: string | undefined): string {
  if (!text) throw new EmptyAIResponseError(provider);
  return text;
}

export async function callGemini(req: Omit<TextRequest, 'system'>): Promise<string> {
  const data = (await postJson(
    'gemini',
    `${GEMINI_ENDPOINT}?key=${encodeURIComponent(req.apiKey)}`,
    {},
    {
      contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
      generationConfig: { temperature: req.temperature, responseMimeType: 'application/json' },
    },
    (cause) => mapFetchFailure('gemini', cause),
  )) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> } | null;
  return requireText('gemini', data?.candidates?.[0]?.content?.parts?.[0]?.text);
}

export async function callOpenAI(req: TextRequest): Promise<string> {
  const data = (await postJson(
    'openai',
    OPENAI_ENDPOINT,
    { authorization: `Bearer ${req.apiKey}` },
    {
      model: OPENAI_MODEL,
      reasoning_effort: 'none',
      temperature: req.temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: req.system },
        { role: 'user', content: req.prompt },
      ],
    },
    (cause) => mapOpenAIFetchFailure(req.apiKey, cause),
  )) as { choices?: Array<{ message?: { content?: string } }> } | null;
  return requireText('openai', data?.choices?.[0]?.message?.content);
}

export async function callAnthropic(req: AnthropicTextRequest): Promise<string> {
  const data = (await postJson(
    'anthropic',
    ANTHROPIC_ENDPOINT,
    {
      'x-api-key': req.apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    {
      model: ANTHROPIC_MODEL,
      max_tokens: req.maxTokens,
      temperature: req.temperature,
      system: req.system,
      messages: [{ role: 'user', content: req.prompt }],
    },
    (cause) => mapFetchFailure('anthropic', cause),
  )) as { content?: Array<{ type: string; text?: string }> } | null;
  return requireText('anthropic', data?.content?.find((c) => c.type === 'text')?.text);
}
