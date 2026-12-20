import type { ScreeningInput, ScreeningResult } from './screeningFallback.js';
import {
  AI_TIMEOUT_MS,
  buildScreeningPrompt,
  parseAiScreeningJson,
  SYSTEM_INSTRUCTION,
} from './screeningGemini.js';

export const DEFAULT_AI_BASE_URL = 'https://api.tokenrouter.com/v1';
export const DEFAULT_AI_MODEL = 'deepseek/deepseek-v4.1-flash-1214';

export interface OpenAiCompatibleOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ChatCompletionPayload {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

export async function runOpenAiCompatibleScreening(
  input: ScreeningInput,
  options: OpenAiCompatibleOptions = {},
): Promise<ScreeningResult> {
  const apiKey = (options.apiKey ?? process.env.AI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new Error('AI_API_KEY belum dikonfigurasi.');
  }

  const baseUrl = (options.baseUrl ?? process.env.AI_BASE_URL ?? DEFAULT_AI_BASE_URL)
    .trim()
    .replace(/\/+$/, '');
  const model = (options.model ?? process.env.AI_MODEL ?? DEFAULT_AI_MODEL).trim() || DEFAULT_AI_MODEL;
  const timeoutMs = options.timeoutMs ?? AI_TIMEOUT_MS;
  const fetchFn = options.fetchImpl ?? fetch;

  const response = await fetchFn(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: buildScreeningPrompt(input) },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI API gagal (HTTP ${response.status}): ${errText.slice(0, 200)}`);
  }

  const payload = (await response.json()) as ChatCompletionPayload;
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(payload.error?.message || 'AI API mengembalikan konten respons kosong.');
  }

  return parseAiScreeningJson(content, 'ai');
}
