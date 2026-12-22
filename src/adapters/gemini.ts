import { ProviderError } from '../errors.js';
import type { Adapter } from '../types.js';
import { requestJson } from './http.js';

const DEFAULT_MODEL = 'gemini-3.8-flash';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const geminiAdapter: Adapter = {
  name: 'gemini',
  defaultModel: DEFAULT_MODEL,
  isEnabled: () => Boolean(process.env.GEMINI_API_KEY),

  async complete(messages, options) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new ProviderError('gemini: GEMINI_API_KEY is not set', 'gemini');
    }
    const model = options.model ?? DEFAULT_MODEL;

    // Gemini takes system text in a separate field.
    const system = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const body: Record<string, unknown> = { contents };
    if (system) body.systemInstruction = { parts: [{ text: system }] };

    const generationConfig: Record<string, unknown> = {};
    if (options.temperature !== undefined) generationConfig.temperature = options.temperature;
    if (options.maxTokens !== undefined) generationConfig.maxOutputTokens = options.maxTokens;
    if (Object.keys(generationConfig).length > 0) body.generationConfig = generationConfig;

    const data = await requestJson(
      'gemini',
      `${BASE}/${model}:generateContent`,
      { 'x-goog-api-key': apiKey },
      body,
      options.signal,
    );

    const parts = data?.candidates?.[0]?.content?.parts;
    const text: unknown = Array.isArray(parts)
      ? parts.map((p: any) => p?.text ?? '').join('')
      : undefined;
    if (typeof text !== 'string' || text === '') {
      const reason = data?.promptFeedback?.blockReason;
      throw new ProviderError(
        `gemini: no text in response${reason ? ` (prompt blocked: ${reason})` : ''}`,
        'gemini',
      );
    }
    return { text, provider: 'gemini', model };
  },
};
